// Run after npm run check:storybook. The clipboard and all external traffic are isolated.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { preview } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const server = await preview({
  configFile: false,
  build: { outDir: 'storybook-static' },
  preview: { host: '127.0.0.1', port: 6184 },
});
const origin = new URL(server.resolvedUrls.local[0]).origin;
let browser;
try {
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_EXECUTABLE });
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  await page.route('**/*', (route) => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort());
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async (value) => {
        if (window.denyCopy) throw new Error('denied');
        window.copiedText = value;
      },
    } });
  });
  const open = async (story) => {
    await page.goto(origin + '/iframe.html?viewMode=story&id=information-mcpsetupguide--' + story);
    await page.getByRole('tab', { name: 'JSON' }).waitFor();
  };
  const button = (name) => page.getByRole('button', { name, exact: true });
  const url = 'https://surveys.example.invalid/api/mcp';
  for (const story of ['json', 'cursor', 'mobile']) {
    await page.setViewportSize({ width: story === 'mobile' ? 320 : 960, height: 900 });
    await open(story);
    assert.ok(await page.getByRole('tab').evaluateAll((tabs) => tabs.every((tab) =>
      tab.clientHeight < 48 && tab.scrollWidth <= tab.clientWidth)));
    await button('Скопировать JSON').click();
    assert.deepEqual(JSON.parse(await page.evaluate(() => window.copiedText)), { mcpServers: { svod: { url } } });
    await page.getByRole('checkbox', { name: 'В файле уже есть другие серверы' }).check();
    await button('Скопировать запись').click();
    const entry = await page.evaluate(() => window.copiedText);
    assert.deepEqual(JSON.parse('{' + entry + ',"other":{"url":"keep"}}'), { svod: { url }, other: { url: 'keep' } });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    if (process.env.MCP_SCREENSHOTS) await page.screenshot({path: process.env.MCP_SCREENSHOTS + '/' + story + '.png'});
    await page.evaluate(() => { window.denyCopy = true; });
    await button('Скопировано').click();
    await page.getByRole('alert').filter({ hasText: 'Браузер' }).waitFor();
    console.log(story, 'OK');
  }
  await open('default');
  await page.getByRole('link', { name: 'Плагины ChatGPT' }).waitFor();
  assert.equal(await page.getByRole('link', { name: 'Подключить к ChatGPT' }).count(), 0);
  await open('published');
  assert.equal(await page.getByRole('link', { name: 'Подключить к ChatGPT' }).getAttribute('href'),
    'https://chatgpt.com/plugins/svod-example');
  console.log('ChatGPT fallback and listing OK');
  await page.goto(origin + '/iframe.html?viewMode=story&id=information-mcpaccess--default');
  const permissions = page.getByRole('combobox', { name: 'Доступ к командам' });
  const write = page.getByRole('checkbox', { name: /Разрешить создание/ });
  await write.waitFor();
  assert.equal(await write.isChecked(), false);
  await write.check();
  const selectTeam = async (label) => {
    await permissions.click();
    await page.locator('.ant-select-item-option-content').getByText(label, { exact: true }).or(
      page.locator('.ant-select-item-option-content').filter({ hasText: label })
    ).click();
  };
  await selectTeam('Исследования');
  await write.waitFor({ state: 'hidden' });
  await selectTeam('Дизайн');
  assert.equal(await write.isChecked(), false);
  await write.check();
  await selectTeam('Все команды аккаунта');
  assert.equal(await write.isChecked(), false);
  await page.goto(origin + '/iframe.html?viewMode=story&id=information-mcpaccess--reader');
  await permissions.waitFor();
  assert.equal(await write.count(), 0);
  console.log('MCP consent: mixed roles, scope change and read-only access OK');
} finally {
  await browser?.close();
  await server.close();
}
