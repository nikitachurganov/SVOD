import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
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
      if (await isPortTaken(Number(port))) return;
      server.config.logger.info(`Локальный API не запущен, запускаю backend на порту ${port}`);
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
    css: { postcss: { plugins: [designScope()] } },
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    build: {
      rollupOptions: {
        output: {
          // Libraries every page needs live in long-cached vendor chunks. Each group has to be named
          // explicitly: a manual chunk takes in the dependencies nobody else claimed, so a lone formily
          // chunk used to swallow React and antd and was preloaded on every page.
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
            if (
              /node_modules\/(antd|@ant-design\/(icons|icons-svg|cssinjs|cssinjs-utils|colors|fast-color|react-slick)|@rc-component|rc-[^/]+|@babel\/runtime|@emotion|dayjs|classnames|throttle-debounce|compute-scroll-into-view|scroll-into-view-if-needed|stylis|json2mq|string-convert|copy-to-clipboard|toggle-selection|resize-observer-polyfill)\//.test(id)
            ) {
              return 'antd-vendor';
            }
            return undefined;
          },
        },
      },
    },
  };
});
