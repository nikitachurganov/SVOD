import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, renameSync } from 'node:fs';
import { connect } from 'node:net';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';

// ─── Two designs in one build (src/shared/config/design.ts) ────────────────────────────────────────
// The stylesheets the redesign rewrote exist twice: the new one at its usual path and the production one
// as `*.classic.css`. Every rule of the new set is limited to `html[data-design="new"]` and every rule of
// the classic set to `html[data-design="classic"]`, so the two never mix whatever order they load in.
const NEW_DESIGN_STYLES = [
  'src/brand-tokens.css',
  'src/index.css',
  'src/research-platform.css',
  'src/survey-home.css',
  'src/pages/AuthPage.css',
  'src/pages/SurveyViewPage.glass.css',
  'src/components/billing/billing.css',
  'src/components/billing/upgrade-flow.css',
  'src/components/billing/upgrade-modal.css',
  'src/components/organization/team-quota.css',
];

type CssRule = { selectors: string[]; parent?: { type: string; name?: string } | null };
type CssRoot = { source?: { input?: { file?: string } }; walkRules: (cb: (rule: CssRule) => void) => void };

const scopeSelector = (selector: string, attr: string): string => {
  const s = selector.trim();
  if (s.startsWith(':root')) return `:root${attr}${s.slice(5)}`;
  if (/^html(?![\w-])/.test(s)) return `html${attr}${s.slice(4)}`;
  return `html${attr} ${s}`;
};

const designScope = () => ({
  postcssPlugin: 'svod-design-scope',
  Once(root: CssRoot) {
    const file = (root.source?.input?.file ?? '').replace(/\\/g, '/');
    const design = /\.classic\.css$/.test(file)
      ? 'classic'
      : NEW_DESIGN_STYLES.some((path) => file.endsWith(`/${path}`))
        ? 'new'
        : null;
    if (!design) return;
    const attr = `[data-design="${design}"]`;
    root.walkRules((rule) => {
      // Frames of an animation are not selectors
      if (rule.parent?.type === 'atrule' && /keyframes$/.test(rule.parent.name ?? '')) return;
      rule.selectors = rule.selectors.map((selector) => scopeSelector(selector, attr));
    });
  },
});

// ─── The local API next to the dev server ──────────────────────────────────────────────────────────
// Without it every screen answers "no connection to the server", so the dev server starts it itself
// when VITE_API_URL points at this computer and nobody listens there yet.
const isPortTaken = (port: number) =>
  new Promise<boolean>((resolve) => {
    const socket = connect({ port, host: '127.0.0.1' });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });

// The port of the database the backend is set up to use, when that database is on this computer
const localDatabasePort = (backendDir: string): number | null => {
  let url = process.env.DATABASE_URL;
  const envFile = `${backendDir}/.env`;
  if (!url && existsSync(envFile)) url = readFileSync(envFile, 'utf8').match(/^DATABASE_URL=(.+)$/m)?.[1]?.trim();
  try {
    const { hostname, port } = new URL(url ?? '');
    return ['localhost', '127.0.0.1'].includes(hostname) ? Number(port || 5432) : null;
  } catch {
    return null;
  }
};

/** Runs a command next to the dev server; true when it finished with success (never throws) */
const run = (command: string, args: string[], cwd: string) =>
  new Promise<boolean>((resolve) => {
    const child = spawn(command, args, { cwd, stdio: 'inherit' });
    child.once('error', () => resolve(false));
    child.once('exit', (code) => resolve(code === 0));
  });

/**
 * Postgres and MinIO live in Docker. After a restart of the computer Docker Desktop is not running, and
 * the API then answers every request with a 500 because it cannot reach the database, so they are brought
 * up here (Docker Desktop first, if it is down).
 */
/**
 * Docker Desktop on Windows may refuse to start after a restart of the computer: it cannot remove the
 * socket files left from the last run ("sailor-ingest.sock: The file cannot be accessed by the system").
 * The cure is to stop its processes and move the two folders that hold only those sockets aside, which
 * keeps the volumes (the local database). "Reset to factory defaults" would erase them.
 */
const repairDockerSockets = async (log: (message: string) => void) => {
  const local = process.env.LOCALAPPDATA;
  if (process.platform !== 'win32' || !local) return;
  for (const image of ['Docker Desktop.exe', 'com.docker.backend.exe', 'docker-desktop.exe']) {
    spawnSync('taskkill', ['/F', '/IM', image], { stdio: 'ignore' });
  }
  await new Promise((resolve) => setTimeout(resolve, 3000));
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
  for (const name of ['Docker/run', 'docker-secrets-engine']) {
    const path = `${local}/${name}`;
    if (!existsSync(path)) continue;
    try {
      renameSync(path, `${path}.broken-${stamp}`);
      log(`Папка ${name} отложена в сторону (${name}.broken-${stamp}): в ней только сокеты`);
    } catch {
      // Still held by a process: the next start will say so
    }
  }
};

const startDatabase = async (backendDir: string, log: (message: string) => void): Promise<boolean> => {
  const compose = ['compose', '-f', 'docker-compose.yml', 'up', '-d', '--wait', 'db', 'minio'];
  const startDesktop = (seconds: number) => run('docker', ['desktop', 'start', '--timeout', String(seconds)], backendDir);
  if (await run('docker', compose, backendDir)) return true;
  log('Docker не отвечает, запускаю Docker Desktop');
  if ((await startDesktop(90)) && (await run('docker', compose, backendDir))) return true;
  log('Docker Desktop не поднялся, чиню сокеты и запускаю заново');
  await repairDockerSockets(log);
  if ((await startDesktop(120)) && (await run('docker', compose, backendDir))) return true;
  log('Не удалось поднять базу данных. Откройте Docker Desktop и перезапустите npm run dev');
  return false;
};

const localBackend = (apiUrl: string | undefined): Plugin => ({
  name: 'svod-local-backend',
  apply: 'serve',
  configureServer(server) {
    if (!apiUrl) return;
    const { hostname, port } = new URL(apiUrl, 'http://unset.invalid');
    const dir = fileURLToPath(new URL('./backend', import.meta.url));
    const python = [`${dir}/.venv/Scripts/python.exe`, `${dir}/.venv/bin/python`].find((path) => existsSync(path));
    if (!python || !port || !['localhost', '127.0.0.1'].includes(hostname)) return;
    server.httpServer?.once('listening', async () => {
      if (await isPortTaken(Number(port))) {
        // A separate uvicorn process can still serve last week's routes after Vite restarts.
        // Probe without credentials. A current API requires authentication and responds with 401.
        try {
          const response = await fetch(`http://127.0.0.1:${port}/screens/available`, {
            signal: AbortSignal.timeout(3000),
            redirect: 'manual',
          });
          await response.body?.cancel();
          if (response.status === 404) {
            server.config.logger.warn(
              `На порту ${port} работает API без модуля «Экраны». Проверьте миграции в backend и перезапустите uvicorn.`,
            );
          }
        } catch {
          server.config.logger.warn(`Не удалось проверить версию локального API на порту ${port}.`);
        }
        return;
      }
      const log = (message: string) => server.config.logger.info(message);
      const databasePort = localDatabasePort(dir);
      if (databasePort && !(await isPortTaken(databasePort))) {
        log(`База данных на порту ${databasePort} не запущена, поднимаю её в Docker`);
        await startDatabase(dir, log);
        // A second dev server (the surveys one) may have started the API while Docker was coming up
        if (await isPortTaken(Number(port))) return;
      }
      log(`Локальный API не запущен, запускаю backend на порту ${port}`);
      const child = spawn(python, ['-m', 'uvicorn', 'app.main:app', '--port', port], { cwd: dir, stdio: 'inherit' });
      // Not on a restart of the dev server (a changed config): the API keeps running then
      process.once('exit', () => child.kill());
    });
  },
});

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  return {
    plugins: [react(), tailwindcss(), localBackend(loadEnv(mode, process.cwd()).VITE_API_URL)],
    server: {
      // On Windows localhost can resolve to ::1 even when IPv6 loopback is unavailable.
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      watch: { ignored: ['**/storybook-static/**'] },
    },
    css: { postcss: { plugins: [designScope()] } },
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    build: {
      rollupOptions: {
        output: {
          // Libraries every page needs live in long-cached vendor chunks. Each group has to be named
          // explicitly: a manual chunk takes in the dependencies nobody else claimed, so a lone formily
          // chunk used to swallow React and was preloaded on every page.
          manualChunks(id) {
            // Vite's own helpers for dynamic imports and CommonJS: needed by the entry from the start
            if (id.includes('vite/preload-helper') || id.includes('commonjsHelpers')) return 'react-vendor';
            if (!id.includes('node_modules')) return undefined;
            if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler|cookie|set-cookie-parser)\//.test(id)) {
              return 'react-vendor';
            }
            if (id.includes('node_modules/@formily/')) {
              return 'formily-runtime';
            }
            return undefined;
          },
        },
      },
    },
  };
});
