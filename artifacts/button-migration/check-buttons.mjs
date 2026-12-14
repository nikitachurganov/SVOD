import { createRequire } from 'node:module';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH);
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_EXECUTABLE });
const context = await browser.newContext({ viewport: { width: 1000, height: 700 } });
const root = resolve('storybook-static');
await context.route('http://storybook.test/**', async route => {
  const pathname = decodeURIComponent(new URL(route.request().url()).pathname);
  const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(root)) return route.abort();
  try { await route.fulfill({ body: await readFile(file), contentType: ({ '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' })[extname(file)] || 'application/octet-stream' }); }
  catch { await route.fulfill({ status: 404 }); }
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
const open = async (id, args = '', theme = 'light') => {
  await page.goto(`http://storybook.test/iframe.html?id=${id}&viewMode=story&globals=theme:${theme}&args=${args}`);
  await page.locator('#storybook-root [data-slot="button"]').first().waitFor();
  await page.waitForTimeout(220);
  return page.locator('#storybook-root [data-slot="button"]').first();
};
try {
  for (const theme of ['light', 'dark']) {
    for (const [size, height] of [['small', 36], ['middle', 44], ['large', 64]]) {
      for (const id of ['actions-button--default', 'actions-aibutton--default']) {
        const button = await open(id, `size:${size}`, theme);
        assert.equal(Math.round((await button.boundingBox()).height), height, `${id} ${theme} ${size}`);
      }
    }
  }
  let button = await open('actions-aibutton--default');
  assert.notEqual(await button.locator('.ai-glow__spark').evaluate(el => getComputedStyle(el).animationName), 'none');
  const before = await button.locator('.ai-glow__spark').evaluate(el => getComputedStyle(el).offsetDistance);
  await page.waitForTimeout(180);
  assert.notEqual(await button.locator('.ai-glow__spark').evaluate(el => getComputedStyle(el).offsetDistance), before);
  await page.screenshot({path: 'artifacts/button-migration/ai-button.png'});
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await button.locator('.ai-glow__spark').evaluate(el => getComputedStyle(el).animationName), 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  for (const state of ['active', 'disabled', 'loading']) {
    button = await open('actions-aibutton--' + state);
    if (state !== 'active') assert.equal(await button.isDisabled(), true);
    if (state === 'loading') assert.equal(await button.getAttribute('aria-busy'), 'true');
    if (await button.locator('.ai-glow__ring').count()) assert.equal(await button.locator('.ai-glow__ring').isVisible(), false);
  }
  for (const state of ['loading','disabled']) {
    button = await open('actions-button--navigation-link', 'state:'+state);
    assert.equal(await button.getAttribute('aria-disabled'), 'true');
    assert.equal(await button.getAttribute('href'), null);
    assert.equal(await button.getAttribute('tabindex'), '-1');
    if(state === 'loading') assert.equal(await button.getAttribute('aria-busy'), 'true');
  }
  button = await open('actions-aibutton--icon-only');
  const box = await button.boundingBox(); assert.equal(box.width, box.height);
  assert.equal(await button.getAttribute('aria-label'), 'Спросить ИИ');
  button = await open('actions-aibutton--toggle');
  await button.focus(); await page.keyboard.press('Space');
  assert.equal(await button.getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Enter');
  assert.equal(await button.getAttribute('aria-pressed'), 'false');
  assert.equal(await button.evaluate(el => getComputedStyle(el).outlineWidth), '2px');
  await page.setViewportSize({width: 390, height: 844});
  button = await open('actions-aibutton--default', '', 'dark');
  await page.screenshot({path: 'artifacts/button-migration/ai-button-dark-mobile.png'});
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.deepEqual(errors, []);
  console.log('PASS: shared button sizes in both themes; AI animation, reduced motion, disabled/loading/active, icon-only, keyboard toggle, focus and mobile overflow.');
} finally { await browser.close(); }
