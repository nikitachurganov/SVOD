/** Browser smoke test against isolated API fixtures; never contacts or mutates the real backend.
 * Build surveys first. Set PLAYWRIGHT_MODULE_PATH if Playwright is provided outside this repo.
 */
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : {}) });
const platform = process.env.RESEARCH_APP_MODE === 'platform';
const port = process.env.RESEARCH_TEST_PORT || '5177';
const origin = process.env.RESEARCH_TEST_URL || `http://127.0.0.1:${port}`;
const outDir = process.env.RESEARCH_TEST_OUT_DIR || (platform ? 'dist' : 'dist-surveys');
const server = process.env.RESEARCH_TEST_URL ? null : spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', outDir, '--host', '127.0.0.1', '--port', port, '--strictPort'], { stdio: 'ignore', windowsHide: true });
if (server) {
  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    try { if ((await fetch(origin)).ok) { ready = true; break; } } catch { /* Vite is starting. */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  if (!ready) { server.kill(); await browser.close(); throw new Error('Local Vite did not start'); }
}
const output = process.env.RESEARCH_SCREENSHOT_DIR || join(tmpdir(), 'svod-research-checks');
await mkdir(output, { recursive: true });
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const timestamp = '2026-11-10T10:00:00Z';
const org = { id: 'team-one', name: 'Продуктовая команда', owner_user_id: 'tester', is_personal: true, my_role: 'owner', members_count: 1 };
const team = { ...org, id: 'team-two', name: 'Другая команда', is_personal: false };
const project = { id: 'project-one', organization_id: org.id, name: 'Клиентский опыт', color: 'orange', description: 'Проверка гипотез', surveys_count: 1, created_at: timestamp, updated_at: timestamp };
let survey = { id: 'study-one', name: 'Опыт доставки', description: '', status: 'draft', organization_id: org.id, project_id: project.id, project_name: project.name, author: { id: 'tester', first_name: 'Анна', last_name: 'Исследователь', middle_name: null, email: 'test@example.invalid' }, methodology_names: [], questions_count: 1, responses_count: 2, public_token: 'fixture-token', created_at: timestamp, updated_at: timestamp, anonymous: true, closes_at: null, methodology_meta: null, methodology_summary: null, pages: [{ id: 'page-one', title: 'Вопросы', fields: [{ id: 'q-one', type: 'radio', label: 'Удобна ли доставка?', required: true, options: [{ id: 'yes', label: 'Да' }, { id: 'no', label: 'Нет' }] }] }] };
const templates = [['usability', 'Юзабилити-тестирование нового продукта', 5], ['insights', 'Сбор инсайтов о функциях', 4], ['cta', 'Тестирование расположения CTA', 4], ['nps', 'Лояльность клиентов — NPS', 2], ['csat', 'Удовлетворённость клиентов — CSAT', 2], ['ces', 'Простота взаимодействия — CES', 2], ['sus', 'Удобство продукта — SUS', 10], ['ueq', 'Впечатление от продукта — UEQ', 26], ['needs', 'Потребности клиентов', 5], ['purchase', 'Обратная связь после покупки', 5], ['brand', 'Узнаваемость бренда', 4], ['event', 'Отзыв о мероприятии', 6], ['employee', 'Вовлечённость сотрудников', 6], ['course', 'Оценка обучения', 5], ['price', 'Восприятие цены', 4]].map(([id, name, questions_count]) => ({ id, name, questions_count, description: 'Готовая анкета', methodology_id: id }));
const question = { field_id: 'q-one', label: 'Удобна ли доставка?', type: 'radio', methodology: null, kind: 'choice', answered: 2, shown: 2, options: [{ label: 'Да', count: 1, percent: 50 }, { label: 'Нет', count: 1, percent: 50 }], mean: null, median: null, mode: null, std: null, distribution: [], samples: [] };
const results = { total: 2, used: 2, excluded: 0, exclude_flagged: true, median_duration_seconds: 20, mean_duration_seconds: 20, completion_rate: 100, first_response_at: timestamp, last_response_at: timestamp, responses_by_day: [{ date: '2026-11-10', count: 2 }], metrics: [], questions: [question] };
let failResults = false;
let failPublish = false;
let aiCalls = 0;
let createCalls = 0;
let templateCalls = 0;
let templateLoads = 0;
let recommendationCalls = 0;
let requestedProject;
let templateCreated = null;
let failTemplate = false;
let catalogError;
const legacyCatalogRequests = [];
let extraSurveys = [];
let projectList = [project];
let delayCatalog = false;
let oldCatalogPending = false;
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce', hasTouch: process.env.RESEARCH_TEST_SCREENS === '1' });
// Start with an isolated account in the new design.
await context.addInitScript(() => { localStorage.setItem('access_token', 'fixture-only'); localStorage.setItem('active_organization_id', 'team-one'); localStorage.setItem('svod.design', 'new'); });
await context.route('**/*', async (route) => {
  const request = route.request();
  if (!['xhr', 'fetch'].includes(request.resourceType())) return route.continue();
  const url = new URL(request.url());
  const path = url.pathname.replace(/^.*?(?=\/(?:auth|organizations|research|screens|public|surveys|survey-projects|survey-templates|billing|notifications|methodologies)(?:\/|$))/, '');
  const method = request.method();
  const reply = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
  if (path === '/auth/me') return reply({ id: 'tester', firstName: 'Анна', lastName: 'Исследователь', email: 'test@example.invalid', emailVerified: true, createdAt: timestamp, role: 'admin' });
  if (path === '/organizations/default') return reply(org);
  if (path === '/organizations/my') return reply([org, team]);
  if (path.endsWith('/seat-usage')) return reply({ billing_enabled: false });
  if (path === '/billing/subscription') return reply({ billing_enabled: false, enforced: false, plan: { code: 'start', title: 'Старт', limits: {}, features: [] }, usage: { ai_tokens: { used: 0, max: 100000 } } });
  if (path === '/billing/plans') return reply({ plans: [], payments_enabled: false });
  if (path === '/notifications') return reply({ items: [], unread_count: 0 });
  if (path.includes('invitations')) return reply([]);
  if (path === '/survey-projects' && method === 'POST') {
    const created = { ...project, ...request.postDataJSON(), id: 'new-project', surveys_count: 0 };
    projectList.push(created);
    return reply(created, 201);
  }
  if (path === '/survey-projects') return reply(url.searchParams.get('organization_id') === team.id ? [] : projectList);
  if (path.startsWith('/survey-projects/')) {
    const id = path.split('/').at(-1);
    const item = projectList.find((candidate) => candidate.id === id);
    if (!item) return reply({ detail: 'Project not found' }, 404);
    if (method === 'PUT') Object.assign(item, request.postDataJSON());
    if (method === 'DELETE') {
      if (item.surveys_count) return reply({ detail: 'project_not_empty' }, 409);
      projectList = projectList.filter((candidate) => candidate.id !== id);
      return route.fulfill({ status: 204, body: '' });
    }
    return reply(item);
  }
  if (path === '/surveys/ai-builder') {
    aiCalls++;
    return reply({ title: aiCalls === 1 ? 'Новый опрос об опыте' : 'Уточнённый опрос', reply: aiCalls === 1 ? 'Черновик готов. Проверьте его в конструкторе.' : 'Предлагаю нейтральную формулировку.', pages: [{ title: 'Вопросы', fields: [{ id: 'q-one', type: 'shortText', label: aiCalls === 1 ? 'Что можно улучшить?' : 'Как прошла доставка?', required: false }] }], methodology_meta: null, methodology_summary: null });
  }
  if (path === '/surveys' && method === 'POST') {
    createCalls++;
    const body = request.postDataJSON();
    survey = { ...survey, ...body, id: 'created-study', project_id: body.project_id || project.id, questions_count: 1, status: 'draft', responses_count: 0 };
    return reply(survey);
  }
  if (path === '/surveys/from-template' && method === 'POST') {
    templateCalls++;
    if (failTemplate) return reply({ detail: 'fixture_failure' }, 500);
    const body = request.postDataJSON();
    requestedProject = body.project_id;
    templateCreated = { ...survey, ...body, project_id: project.id, project_name: project.name, id: 'template-created', status: 'draft', responses_count: 0 };
    return reply(templateCreated, 201);
  }
  if (path === '/surveys' || path === '/research') {
    if (path === '/research' && catalogError) return reply({ detail: catalogError.detail }, catalogError.status);
    if (path === '/surveys') legacyCatalogRequests.push(url.searchParams);
    const snapshot = url.searchParams.get('organization_id') === team.id ? [] : [survey, ...extraSurveys];
    if (delayCatalog && url.searchParams.get('organization_id') === org.id) {
      oldCatalogPending = true;
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
    return reply(snapshot);
  }
  if (path === `/surveys/${survey.id}/project` && method === 'PATCH') {
    const target = projectList.find((item) => item.id === request.postDataJSON().project_id);
    survey = { ...survey, project_id: target.id, project_name: target.name };
    return reply(survey);
  }
  if (path.match(/^\/surveys\/[^/]+\/status$/)) {
    if (failPublish) return reply({ detail: 'network_test' }, 500);
    survey = { ...survey, status: request.postDataJSON().status };
    return reply(survey);
  }
  if (path.match(/^\/surveys\/[^/]+\/results$/)) return failResults ? reply({ detail: 'fixture_failure' }, 500) : reply(results);
  if (path.endsWith('/ai-summary')) return reply({ bullets: ['Мнения о доставке разделились'], evidence: [['q-one']], generated_at: timestamp, responses_used: 2, exclude_flagged: true, stale: false });
  if (path.match(/^\/surveys\/[^/]+\/responses$/)) return reply({ total: 0, items: [], limit: 20, offset: 0 });
  if (path.match(/^\/surveys\/[^/]+$/)) {
    if (method === 'DELETE') { survey = { ...survey, status: 'archived' }; return route.fulfill({ status: 204, body: '' }); }
    if (path === '/surveys/template-created') return reply(templateCreated);
    if (method === 'PUT') survey = { ...survey, ...request.postDataJSON() };
    return reply(survey);
  }
  if (path === '/survey-templates') { templateLoads++; return reply(templates); }
  if (path === '/survey-templates/recommend' && method === 'POST') {
    recommendationCalls++;
    const { organization_id, brief } = request.postDataJSON();
    if (organization_id !== org.id || !brief) return reply({}, 422);
    if (brief === 'Ошибка сервиса') return reply({}, 502);
    if (brief.startsWith('Изучить маршруты')) return reply([]);
    return reply([
      { ...templates.find(item => item.id === 'nps'), reason: 'Покажет готовность рекомендовать доставку знакомым.' },
      { ...templates.find(item => item.id === 'csat'), reason: 'Поможет узнать, чем клиенты довольны после доставки.' },
    ]);
  }
  if (path.startsWith('/survey-templates/')) return reply({ ...templates.find((item) => path.endsWith(item.id)), pages: survey.pages, methodology_meta: {} });
  if (path === '/methodologies') return reply({ version: '1', categories: [], methodologies: [] });
  // Unknown API endpoints are refused, so fixture omissions cannot reach live data.
  if (/^\/(auth|organizations|research|screens|public|surveys|survey-projects|survey-templates|billing|notifications|methodologies)(\/|$)/.test(path)) return reply({ detail: 'unhandled_fixture', path }, 404);
  return route.abort();
});
const page = await context.newPage();
let acceptNativeDialogs = true;
page.on('dialog', (dialog) => acceptNativeDialogs ? dialog.accept() : dialog.dismiss());
const errors = [];
page.on('pageerror', (error) => {
  const details = `${new URL(page.url()).pathname}: ${error.stack || error.message}`;
  if (!errors.includes(details)) errors.push(details);
});
const visible = async (locator) => { await locator.waitFor({ state: 'visible', timeout: 20000 }); };
const aiInput = page.getByRole('textbox', { name: 'Сообщение ИИ-помощнику', exact: true });
const openRowMenu = async () => {
  const row = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: survey.name, exact: true }) });
  await row.hover();
  await row.getByRole('button', { name: `Действия с тестом «${survey.name}»`, exact: true }).click();
};
// The team switcher: in the sidebar, or in the bottom bar on a phone
const openWorkspace = async () => page.getByRole('button', { name: 'Рабочее пространство', exact: true }).click();
const screenshot = async (name) => page.screenshot({ path: join(output, `${name}.png`), fullPage: true, animations: 'disabled' });
try {
  if (process.env.RESEARCH_TEST_GUIDE === '1') {
    let turns = 0;
    await page.route('**/research/guide', async route => {
      turns++;
      const request = route.request().postDataJSON();
      assert(request.organization_id === org.id, 'Assistant uses selected team');
      assert(request.messages.at(-1).role === 'user', 'Assistant receives conversation');
      await route.fulfill({ json: turns === 1
        ? { message: 'Вы хотите проверить поиск кнопки?', recommendation: null }
        : { message: 'Для этой задачи подойдёт первый клик.', recommendation: 'click' } });
    });
    await page.goto(origin + '/surveys/new?project=' + project.id);
    await visible(page.getByRole('heading', { name: 'Новый тест' }));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.mouse.move(2, 2);
    await page.waitForTimeout(200);
    assert((await page.locator('.research-guide-eyes').getAttribute('style'))?.includes('translate'), 'Eyes follow cursor');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(100);
    assert(!(await page.locator('.research-guide-eyes').getAttribute('style'))?.includes('translate'), 'Reduced motion resets gaze');
    await page.getByRole('button', { name: 'Помощник по выбору исследования' }).click();
    await screenshot('new-test-guide');
    const goal = page.getByLabel('Что вы хотите узнать?');
    await goal.fill('Строка\n'.repeat(12));
    const dimensions = await goal.evaluate(node => ({ height: node.clientHeight, scroll: node.scrollHeight }));
    assert(dimensions.scroll > dimensions.height, 'Long prompt is bounded and scrollable');
    await goal.fill('Хочу понять, находят ли люди кнопку');
    await goal.press('Shift+Enter');
    assert((await goal.inputValue()).includes('\n'), 'Shift+Enter inserts a line break');
    await goal.press('Enter');
    await visible(page.getByText('Вы хотите проверить поиск кнопки?'));
    await goal.fill('Да, на макете');
    await page.getByRole('button', { name: 'Отправить' }).click();
    await visible(page.getByText('Для этой задачи подойдёт первый клик.'));
    await page.getByRole('button', { name: 'Открыть конструктор' }).click();
    await page.waitForURL(/\/surveys\/new\/screens\?.*template=click/);
    assert(new URL(page.url()).searchParams.get('project') === project.id, 'Project preserved');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin + '/surveys/new');
    await page.getByRole('button', { name: 'Помощник по выбору исследования' }).click();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal overflow');
    await screenshot('new-test-guide-mobile');
    assert(errors.length === 0, errors.join('; '));
    console.log('PASS: assistant clarification, recommendation, confirmation and project handoff');
  } else if (process.env.RESEARCH_TEST_SCREENS === '1') {
    const {testScreens} = await import('./test-screens-workflow.mjs');
    await testScreens({page,origin,org,project,screenshot,visible,assert});
    assert(errors.length===0,errors.join('; '));
  } else if (process.env.RESEARCH_TEST_DND === '1') {
    const field = (id, label) => ({ id, type: 'input', label, required: false });
    survey.pages = [{
      id: 'one',
      title: 'Страница 1',
      fields: [
        field('top', 'Отдельное поле'),
        {
          id: 'group', type: 'group', label: 'Моя группа', required: false,
          children: [field('child-1', 'Первое внутри'), field('child-2', 'Второе внутри')],
        },
      ],
    }];
    await page.setViewportSize({ width: 1202, height: 1250 });
    await page.goto(origin + '/surveys/study-one/edit');
    const canvas = page.locator('.form-builder-canvas');
    const labels = canvas.locator('textarea');
    await visible(labels.filter({ hasText: 'Отдельное поле' }));

    const handleLabel = 'Перетащите для перемещения поля';
    const handle = (label) => {
      const card = label === 'Моя группа'
        ? canvas.getByText('Группа полей', { exact: true })
            .locator(`xpath=ancestor::div[*[@aria-label="${handleLabel}"]][1]`)
        : labels.filter({ hasText: label })
            .locator(`xpath=ancestor::div[.//*[@aria-label="${handleLabel}"]][1]`);
      return card.getByLabel(handleLabel, { exact: true }).first();
    };
    const drag = async (from, to) => {
      const start = await handle(from).boundingBox();
      const target = await handle(to).boundingBox();
      assert(start && target, `Missing drag target for ${from} → ${to}`);
      await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
      await page.mouse.down();
      await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2 + 5, { steps: 18 });
      await page.mouse.up();
    };
    const assertOrder = async (expected) => {
      const actual = await labels.evaluateAll(elements => elements.map(element => element.value).filter(Boolean));
      assert(actual.join('|') === expected.join('|'), `Expected ${expected.join(', ')}, got ${actual.join(', ')}`);
    };
    await drag('Отдельное поле', 'Первое внутри');
    await assertOrder(['Моя группа', 'Первое внутри', 'Второе внутри', 'Отдельное поле']);
    await drag('Отдельное поле', 'Второе внутри');
    await assertOrder(['Отдельное поле', 'Моя группа', 'Первое внутри', 'Второе внутри']);
    await drag('Моя группа', 'Отдельное поле');
    await assertOrder(['Моя группа', 'Первое внутри', 'Второе внутри', 'Отдельное поле']);
    await drag('Второе внутри', 'Первое внутри');
    await assertOrder(['Моя группа', 'Второе внутри', 'Первое внутри', 'Отдельное поле']);
    await drag('Первое внутри', 'Отдельное поле');
    await assertOrder(['Моя группа', 'Второе внутри', 'Первое внутри', 'Отдельное поле']);
    assert(errors.length === 0, errors.join('; '));
    console.log('PASS: field and group reordering, nested fields and group boundaries');

    survey.pages[0].fields = [{
      id: 'group', type: 'group', label: 'Оценка', required: false,
      children: Array.from({ length: 8 }, (_, i) => ({
        id: 'rating-' + i, type: 'radio', label: 'Оценка ' + i, required: true,
        options: ['Хорошо', 'Средне', 'Плохо'],
      })),
    }];
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.reload();
    const viewport = page.getByRole('region', { name: 'Холст конструктора' });
    const conditions = viewport.getByRole('button', { name: 'Условия', exact: true }).nth(1);
    await visible(conditions);
    const scrollAt = async (x, y) => {
      const top = await viewport.evaluate(el => el.scrollTop);
      await page.mouse.move(x, y);
      await page.mouse.wheel(0, 120);
      await page.waitForFunction(before => document.querySelector('.form-builder-canvas__viewport').scrollTop > before,
        top, { timeout: 3000 });
    };
    const bounds = await canvas.boundingBox();
    await scrollAt(bounds.x + 8, bounds.y + bounds.height / 2);
    await scrollAt(bounds.x + bounds.width / 2, bounds.y + bounds.height - 8);
    await conditions.evaluate(el => el.scrollIntoView({ block: 'center' }));
    await conditions.hover();
    const hint = page.locator('[data-slot="tooltip-content"]').filter({ hasText: 'Условия' });
    await visible(hint);
    const box = await hint.boundingBox();
    await scrollAt(box.x + box.width / 2, box.y + box.height / 2);
    await hint.waitFor({ state: 'hidden' });
    assert(errors.length === 0, errors.join('; '));
    console.log('PASS: wheel scroll over canvas gutters and the conditions tooltip without a click');
  } else if (process.env.RESEARCH_TEST_RESPONSES === '1') {
    const { checkResponses } = await import('./test-survey-states.mjs');
    await checkResponses({ page, origin, survey, errors, screenshot, setSurvey: next => { survey = next; } });
  } else if (process.env.RESEARCH_TEST_FOCUS === '1') {
    const dialog = page.getByRole('dialog');
    page.setDefaultTimeout(7000);
    for (const action of ['Изменить', 'Удалить']) {
      await page.goto(origin + '/surveys/projects');
      await page.getByRole('button', { name: `Действия с проектом «${project.name}»` }).click();
      await page.getByRole('menuitem', { name: action }).click();
      await visible(dialog);
      await page.keyboard.press('Tab');
      await page.keyboard.press('Shift+Tab');
      await screenshot('project-' + action);
      console.log(action, 'browser errors:', errors.length);
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
    }
    survey = { ...survey, responses_count: 0 };
    await page.goto(origin + '/surveys/study-one/edit');
    const title = page.getByRole('textbox', { name: 'Редактирование опроса' });
    await title.fill('Проверка отмены перехода');
    for (const name of ['Настройки', 'Сводка']) {
      await page.getByRole('tab', { name, exact: true }).click();
      await visible(dialog);
      await dialog.getByRole('button', { name: 'Остаться' }).click();
      await dialog.waitFor({ state: 'hidden' });
      assert(await title.inputValue() === 'Проверка отмены перехода', 'Cancel keeps unsaved changes');
    }
    await page.getByRole('tab', { name: 'Настройки' }).click();
    await dialog.getByRole('button', { name: 'Уйти без сохранения' }).click();
    await visible(page.getByRole('tab', { name: 'Настройки', selected: true }));
    assert(!errors.length, errors.join('\n'));
    console.log('PASS: project dialog focus, cancelling and confirming navigation with unsaved edits');
  } else if (process.env.RESEARCH_TEST_STATES === '1') {
    const { checkSurveyStates } = await import('./test-survey-states.mjs');
    await checkSurveyStates({
      page, origin, survey, question, results, org, project, errors, screenshot,
      setRole: role => { org.my_role = role; },
      setSurvey: next => { survey = next; },
    });
  } else if (process.env.RESEARCH_TEST_MCP === '1') {
    const url = 'https://surveys.example.invalid/api/mcp';
    const connections = [];
    await page.route('**/mcp/connections', (route) => route.fulfill({ json: { url, connections } }));
    await page.addInitScript(() => {
      localStorage.setItem('svod.release-announcement-seen:mcp-2026-12-11:tester', '1');
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
        writeText: async (text) => { window.fixtureClipboard = text; },
      } });
    });
    await page.goto(origin + '/profile?tab=integrations');
    const copy = async (name) => {
      await page.evaluate(() => { window.fixtureClipboard = ''; });
      await page.getByRole('button', { name, exact: true }).click();
      await page.waitForFunction(() => window.fixtureClipboard, null, { timeout: 3000 });
      return page.evaluate(() => window.fixtureClipboard);
    };
    await visible(page.getByRole('tab', { name: 'Codex', selected: true }));
    for (const [client, label] of [['Codex', 'команду'], ['Cursor', 'JSON'], ['ChatGPT', 'адрес'], ['Claude', 'адрес']]) {
      await page.getByRole('tab', { name: client, exact: true }).click();
      await screenshot('mcp-' + client);
      const quick = client === 'Codex' || client === 'Cursor';
      if (!quick) await page.getByText('Попросить ИИ помочь с настройкой', { exact: true }).click();
      const prompt = await copy(quick ? 'Скопировать сообщение' : 'Скопировать промпт');
      assert([client, url, 'list_teams', 'OAuth'].every((part) => prompt.includes(part)), 'Prompt for ' + client);
      if (quick) {
        const [json, instruction] = prompt.split('\n\n');
        assert(JSON.parse(json).mcpServers.svod.url === url && instruction.includes(client), 'Chat message for ' + client);
        assert(!await page.getByRole('button', { name: 'Скопировать ' + label }).isVisible(), 'Manual settings collapsed');
        await page.getByText('Текст сообщения', { exact: true }).click();
        assert(await page.locator('details[open] > div').textContent() === prompt, 'Message preview matches clipboard');
        await page.getByText('Настроить вручную', { exact: true }).click();
      }
      const value = await copy('Скопировать ' + label);
      const address = client === 'Cursor' ? JSON.parse(value).mcpServers.svod.url : value;
      assert(address === (client === 'Codex' ? 'codex mcp add svod --url ' + url : url), 'Settings for ' + client);
    }
    connections.push(
      { id: 'one', client_name: 'Codex', team_name: 'Команда СВОДа', all_teams: false, allow_write: false, created_at: timestamp },
      { id: 'all', client_name: 'Cursor', team_name: null, all_teams: true, allow_write: true, created_at: timestamp },
    );
    await page.getByRole('button', { name: 'Обновить список' }).click();
    await visible(page.getByText('Команда СВОДа · Только чтение'));
    await visible(page.getByText('Все команды аккаунта · Запись по правам в команде'));
    await page.setViewportSize({ width: 360, height: 800 });
    await page.getByRole('tab', { name: 'Codex' }).click();
    await screenshot('mcp-mobile');
    await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('Denied'); }; });
    await page.getByRole('button', { name: 'Скопировать сообщение' }).click();
    await visible(page.getByText(/Браузер не разрешил/));
    await visible(page.getByText(/Подключи СВОД глобально в Codex/));
    await screenshot('mcp-mobile-fallback');
    assert(await page.locator('.profile-page').evaluate((node) => node.scrollWidth <= node.clientWidth), 'Mobile overflow');
    console.log('PASS: MCP settings, prompts, refresh, mobile and manual copy fallback');
  } else if (process.env.RESEARCH_TEST_CREATION === '1') {
    const start = page.getByRole('button', { name: 'Новый тест', exact: true });
    const surveyType = page.locator('.app-dashboard-page').getByRole('button', { name: 'Опрос', exact: true });
    const surveyDialog = page.getByRole('dialog', { name: 'Как начнем', exact: true });
    const shortcuts = page.getByRole('group', { name: 'Быстрое создание теста' });
    const quickSurvey = shortcuts.getByRole('button', { name: 'Опрос', exact: true });
    const checkQuickRow = async () => {
      const group = await shortcuts.boundingBox();
      const button = await page.locator('.app-home-card').getByRole('button', { name: 'Новый тест', exact: true }).boundingBox();
      assert(
        group && button && button.x > group.x + group.width
          && Math.abs(button.y + button.height / 2 - group.y - group.height / 2) < 2,
        'New test stays to the right of the quick actions on the same row',
      );
    };
    const templatesHeading = page.getByRole('main').getByRole('heading', { name: 'Шаблоны опросов' });
    const brief = surveyDialog.getByRole('textbox', { name: 'Тема, цель и аудитория опроса' });
    const recommend = surveyDialog.getByRole('button', { name: 'Подобрать шаблон' });
    const allTemplates = surveyDialog.getByRole('link', { name: 'Все шаблоны', exact: true });
    const checkBriefScroll = async () => {
      const emptyHeight = (await brief.boundingBox()).height;
      const fourLines = 'Тема опроса\nЦель опроса\nАудитория\nСроки';
      await brief.fill(fourLines);
      assert(await brief.evaluate(el => el.rows === 4 && el.scrollHeight === el.clientHeight),
        'Four lines fit without scrolling');
      await brief.fill(fourLines + '\nПредложения');
      assert(await brief.evaluate(el => {
        el.scrollTop = el.scrollHeight;
        return getComputedStyle(el).overflowY === 'auto' && el.scrollTop > 0;
      }), 'The fifth line scrolls inside the brief');
      assert((await brief.boundingBox()).height === emptyHeight, 'The template brief keeps its initial height');
      await brief.fill('');
      assert(await brief.evaluate(el => el.scrollHeight === el.clientHeight), 'Clearing the field removes overflow');
    };
    const checkStartLayout = async (mobile) => {
      assert(await surveyDialog.evaluate(el => getComputedStyle(el).backgroundColor === getComputedStyle(document.querySelector('#main-content')).backgroundColor),
        'Survey dialog matches the content background');
      const ai = await surveyDialog.getByRole('link', { name: /С помощью ИИ/ }).boundingBox();
      const manual = await surveyDialog.getByRole('link', { name: /Вручную/ }).boundingBox();
      const finder = await surveyDialog.getByRole('heading', { name: 'Подберем готовый шаблон' }).boundingBox();
      const input = await brief.boundingBox();
      const pick = await recommend.boundingBox();
      const catalog = await allTemplates.boundingBox();
      assert(await allTemplates.getAttribute('data-variant') === 'ghost', 'All templates uses the ghost variant');
      assert(Math.abs(pick.x - input.x) < 1 && pick.y === catalog.y && pick.x + pick.width < catalog.x,
        'Template actions sit side by side at the left edge of the field');
      assert(await surveyDialog.locator('form button svg').count() === 0, 'Template actions are text only');
      assert(mobile ? ai.y < manual.y : ai.x < manual.x && ai.y === manual.y, 'AI and manual creation come first');
      assert(manual.y + manual.height <= finder.y && finder.y < input.y && input.y + input.height <= catalog.y,
        'The template finder follows the creation cards and precedes the full catalog');
    };
    const deliveryGoal = 'Узнать, готовы ли клиенты рекомендовать нашу доставку и что можно улучшить.';
    const checkWidth = async () => assert(await page.locator('.app-dashboard-page').evaluate(el => el.scrollWidth <= el.clientWidth), 'No horizontal overflow');
    await page.goto(origin + '/surveys');
    await visible(quickSurvey);
    assert(templateLoads === 0, 'Home shortcuts do not load templates');
    assert(await shortcuts.getByRole('button').count() === 4, 'Home shows four distinct test types');
    assert(await shortcuts.getByRole('button', { disabled: false }).count() === 2, 'Survey and five-second shortcuts are enabled');
    await checkQuickRow();
    await screenshot('home-shortcuts');
    const comingSoon = page.getByRole('tooltip', { name: 'Этот тип теста скоро появится в сервисе' });
    for (const name of ['Предпочтение', 'Figma']) {
      const locked = shortcuts.getByRole('button', { name, exact: true, disabled: true });
      await locked.hover();
      await visible(comingSoon);
      const box = await locked.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height + 48, { steps: 10 });
      await comingSoon.waitFor({ state: 'hidden' });
    }
    await quickSurvey.focus();
    await page.keyboard.press('Tab');
    await visible(comingSoon);
    await page.keyboard.press('Escape');
    await comingSoon.waitFor({ state: 'hidden' });
    await quickSurvey.click();
    await visible(brief);
    assert(await surveyDialog.evaluate(el => el === document.activeElement), 'Opening the dialog leaves the template brief inactive');
    await checkStartLayout(false);
    assert(await recommend.isEnabled() && await allTemplates.isEnabled() && templateLoads === 0, 'Both template actions are enabled at first');
    await brief.focus();
    assert(await brief.evaluate(el => {
      const style = getComputedStyle(el);
      return el.matches('.sv-field:focus') && style.outlineStyle === 'none' && style.resize === 'none'
        && style.borderRadius === '12px' && style.paddingLeft === '16px' && style.minHeight === '44px';
    }), 'The template finder uses the standard multiline field and focus treatment');
    await screenshot('template-finder');
    await recommend.click();
    await visible(surveyDialog.getByText('Укажите тему или цель опроса.'));
    assert(await brief.evaluate(el => el === document.activeElement) && recommendationCalls === 0, 'An empty brief returns focus without requesting AI');
    await checkBriefScroll();
    await brief.fill('Ошибка сервиса');
    await recommend.click();
    await visible(surveyDialog.getByRole('alert'));
    await brief.fill(deliveryGoal);
    await recommend.click();
    await visible(surveyDialog.getByRole('button', { name: /Лояльность клиентов/ }));
    await visible(surveyDialog.getByText('Покажет готовность рекомендовать доставку знакомым.'));
    await screenshot('template-results');
    assert(templateLoads === 0 && aiCalls === 0 && templateCalls === 0, 'Recommendations do not trigger creation or the AI builder');
    assert(new URL(page.url()).pathname === '/surveys', 'Quick creation keeps the home page open');
    await page.keyboard.press('Escape');
    await surveyDialog.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => document.activeElement?.textContent === 'Опрос');
    const loadsBeforePicker = templateLoads;
    await start.click();
    await visible(surveyType);
    assert(templateLoads === loadsBeforePicker, 'No template requests before choosing the survey type');
    assert(await page.locator('.app-dashboard-page button:disabled').count() === 19, 'Unavailable tests are disabled');
    assert(await page.getByRole('main').getByText(/^(Вопрос|Выбор|Шкала|Матрица)$/).count() === 0, 'Question fields are absent from the test picker');
    assert(await page.locator('.app-dashboard-page button:enabled, .app-dashboard-page a').count() === 4, 'Survey, Screens and two image templates are available');
    await screenshot('new-test');
    for (const width of [320, 768, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await checkWidth();
    }
    const pickerUrl = page.url();
    await surveyType.click();
    await allTemplates.click();
    await visible(templatesHeading);
    assert(new URL(page.url()).pathname === '/surveys/templates' && !await surveyDialog.isVisible(), 'The catalog opens on its own page');
    await visible(page.getByRole('button', { name: /Лояльность клиентов/ }));
    await screenshot('new-survey');
    const gallery = page.getByRole('region', { name: 'Шаблоны опросов' });
    assert(await gallery.getByRole('button').count() === templates.length, 'All templates are in the survey gallery');
    const nps = gallery.getByRole('button', { name: /Лояльность клиентов/ });
    await nps.click();
    const preview = page.getByRole('dialog', { name: 'Лояльность клиентов — NPS' });
    await visible(preview.getByRole('heading', { name: 'Вопросы' }));
    await page.keyboard.press('Escape');
    await preview.waitFor({ state: 'hidden' });
    await visible(templatesHeading);
    await page.waitForFunction(() => document.activeElement?.matches('button') && document.activeElement.textContent.includes('Лояльность клиентов'));
    await page.goBack();
    await page.waitForURL(pickerUrl);
    await visible(surveyType);
    await surveyType.click();
    await visible(brief);
    await page.getByRole('link', { name: /Вручную/ }).click();
    await visible(page.getByPlaceholder('Название опроса'));
    assert(new URL(page.url()).searchParams.get('mode') === 'manual', 'Manual editor');
    await page.goto(origin + '/surveys/studies');
    await start.click();
    await surveyType.click();
    await page.getByRole('link', { name: /С помощью ИИ/ }).click();
    await visible(page.getByPlaceholder('Название опроса'));
    assert(!new URL(page.url()).searchParams.has('mode'), 'AI editor');
    await page.goto(origin + '/surveys/projects/' + project.id);
    await start.first().click();
    await surveyType.click();
    await visible(brief);
    for (const name of [/Вручную/, /С помощью ИИ/]) {
      const href = await page.getByRole('link', { name }).getAttribute('href');
      assert(new URL(href, origin).searchParams.get('project') === project.id, 'Editor preserves project');
    }
    const unusualGoal = 'Изучить маршруты перелётных птиц по наблюдениям местных жителей.';
    await brief.fill(unusualGoal);
    await recommend.click();
    await visible(surveyDialog.getByText('Подходящего шаблона нет'));
    await screenshot('template-no-match');
    await surveyDialog.getByRole('link', { name: 'Собрать с помощью ИИ' }).click();
    await visible(aiInput);
    assert(await aiInput.inputValue() === unusualGoal, 'AI composer receives an editable brief');
    assert(new URL(page.url()).searchParams.get('project') === project.id && !decodeURIComponent(page.url()).includes(unusualGoal), 'Project preserved without putting the brief in the URL');
    assert(aiCalls === 0, 'Opening the builder does not submit the brief');
    await page.goto(origin + '/surveys/new?project=' + project.id);
    await surveyType.click();
    await brief.fill(deliveryGoal);
    await recommend.click();
    await page.getByRole('button', { name: /Лояльность клиентов/ }).click();
    const create = page.getByRole('dialog').getByRole('button', { name: 'Создать опрос' });
    await visible(create);
    assert(templateCalls === 0, 'Preview creates no draft');
    await create.click();
    await page.waitForURL('**/surveys/template-created/edit');
    assert(templateCalls === 1 && requestedProject === project.id, 'Template preserves project');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto(origin + '/surveys');
    await visible(quickSurvey);
    assert(await page.locator('.app-survey-home__viewport').evaluate(el => el.scrollWidth <= el.clientWidth), 'Shortcuts fit the mobile home page');
    await checkQuickRow();
    await screenshot('home-shortcuts-mobile');
    await page.locator('.app-mobile-nav').getByRole('button', { name: 'Новый тест' }).click();
    await visible(surveyType);
    await checkWidth();
    await screenshot('new-test-mobile');
    await surveyType.click();
    await visible(brief);
    await page.setViewportSize({ width: 320, height: 844 });
    await checkStartLayout(true);
    await page.setViewportSize({ width: 390, height: 844 });
    await checkStartLayout(true);
    await screenshot('template-finder-mobile');
    await checkBriefScroll();
    await brief.fill(deliveryGoal);
    await recommend.click();
    await visible(surveyDialog.getByText('Лучшее совпадение'));
    await screenshot('template-results-mobile');
    for (const width of [320, 768, 390]) {
      await page.setViewportSize({ width, height: 480 });
      await page.waitForFunction(el => {
        const bounds = el.getBoundingClientRect();
        const body = el.querySelector('[data-slot="dialog-body"]');
        return bounds.left >= 0 && bounds.right <= innerWidth && bounds.height <= innerHeight
          && body.scrollWidth <= body.clientWidth && body.scrollHeight > body.clientHeight;
      }, await surveyDialog.elementHandle(), { timeout: 5000 });
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await allTemplates.click();
    await visible(templatesHeading);
    await visible(page.getByRole('button', { name: /Лояльность клиентов/ }));
    await screenshot('new-survey-mobile');
    await page.getByRole('button', { name: /Лояльность клиентов/ }).click();
    failTemplate = true;
    await create.click();
    await visible(page.getByText('Не удалось создать опрос. Попробуйте ещё раз.'));
    failTemplate = false;
    await create.click();
    await page.waitForURL('**/surveys/template-created/edit');
    assert(templateCalls === 3 && requestedProject === undefined, 'Retry succeeds with the default project');
    await page.goto(origin + '/surveys/new/survey');
    await visible(page.getByRole('main').getByRole('heading', { name: 'Новый опрос' }));
    await page.getByRole('link', { name: 'Все шаблоны', exact: true }).click();
    await visible(page.getByRole('button', { name: /Лояльность клиентов/ }));
    org.my_role = 'reader';
    await page.goto(origin + '/surveys/new');
    await page.waitForURL('**/surveys');
    await visible(page.locator('#app-recent-title'));
    assert(await shortcuts.count() === 0, 'Readers do not see quick creation');
    assert(await start.count() === 0, 'Reader cannot create a test');
    await page.goto(origin + '/surveys/templates');
    await page.getByRole('button', { name: /Лояльность клиентов/ }).click();
    await visible(page.getByRole('dialog').getByRole('heading', { name: 'Вопросы' }));
    assert(await create.count() === 0, 'Reader can preview the legacy link without creating a draft');
    assert(errors.length === 0, errors.join(', '));
    console.log('PASS: test picker, manual and AI editors, project templates, mobile and reader permissions');
  } else if (process.env.RESEARCH_TEST_RESULTS === '1') {
    survey = { ...survey, status: 'archived', responses_count: 16 };
    await page.route('https://mc.yandex.ru/**', (route) => route.abort());
    await page.route('**/auth/me', (route) => route.fulfill({ json: {
      id: 'tester', firstName: 'Анна', lastName: 'Исследователь', email: 'test@example.invalid',
      emailVerified: true, createdAt: timestamp, role: 'user',
    } }));
    const reports = [];
    page.on('console', (message) => {
      if (message.type() === 'warning' && message.text().startsWith('survey_results_error ')) {
        reports.push(message.args()[1].jsonValue());
      }
    });
    const cases = [500, 403, 404, 504, 'network', 'empty'];
    const outcome = [...cases];
    await page.route(/\/surveys\/study-one\/results\?/, (route) => {
      const status = outcome.shift();
      if (status === 'network') return route.abort('failed');
      if (status === 'empty') return route.fulfill({ status: 200, body: '' });
      if (status) return route.fulfill({ status, json: { detail: 'private error text' } });
      return route.fulfill({ json: { ...results, total: 16, used: 16 } });
    });
    await page.goto(`${origin}/surveys/study-one/form`);
    await visible(page.getByText(question.label, { exact: true }).first());
    await visible(page.getByRole('tab', { name: 'Ответы (16)' }));
    assert(reports.length === 0, 'Background error was reported as visible');
    const panel = page.getByRole('tabpanel');
    const alert = panel.getByText('Не удалось загрузить результаты');
    const retry = panel.getByRole('button', { name: 'Повторить' });
    for (const name of ['Аналитика', 'Сводка', 'Аналитика']) {
      await page.getByRole('tab', { name, exact: true }).click();
      await visible(alert);
    }
    for (const [index, expected] of cases.entries()) {
      if (index > 0) {
        const next = page.waitForEvent('console', (message) => message.text().startsWith('survey_results_error '));
        await retry.click();
        await next;
      }
      const report = await reports[index];
      const reason = typeof expected === 'number' ? 'http' : expected;
      const status = typeof expected === 'number' ? expected : 0;
      assert(report?.reason === reason && report.http_status === status && report.retry === (index > 0), 'Wrong failure or retry');
      assert(report.tab === 'analytics' && report.archived && Object.keys(report).length === 5, 'Unexpected diagnostic fields');
    }
    await retry.click();
    await visible(panel.locator('.survey-basis'));
    assert(reports.length === cases.length && errors.length === 0, 'Duplicate reports or page errors');
    assert(await page.evaluate(() => !window.ym && !document.querySelector('script[src*="mc.yandex"]')), 'Unexpected counter in service');
    console.log('PASS: archived results, error visibility, retries, network, empty response and recovery');
  } else if (process.env.RESEARCH_TEST_TABS === '1') {
    // Keep analytics pending while navigating from a direct link, without a list preview.
    const pending = Promise.withResolvers();
    await page.route(/\/surveys\/study-one\/(results|responses)\?/, async (route) => {
      await pending.promise;
      await route.fallback();
    });
    await page.goto(`${origin}/surveys/study-one`, { timeout: 180000 });
    const trail = page.locator('.app-route-breadcrumbs');
    await visible(trail.getByText(survey.name, { exact: true }));
    await visible(page.getByText(question.label, { exact: true }).first());
    await trail.evaluate((node) => {
      const original = node.textContent;
      const observer = new MutationObserver(() => {
        if (document.querySelector('.app-route-breadcrumbs')?.textContent !== original) {
          observer.disconnect();
          throw new Error('Breadcrumbs changed during tab navigation');
        }
      });
      observer.observe(node.parentElement, { subtree: true, childList: true, characterData: true });
    });
    const historyStart = await page.evaluate(() => history.length);
    const tabs = ['Сводка', 'Аналитика', 'Ответы (2)', 'Настройки', 'Вопросы', 'Аналитика'];
    for (const name of tabs) {
      const tab = page.getByRole('tab', { name, exact: true });
      await tab.click();
      await visible(page.getByRole('tab', { name, exact: true, selected: true }));
      if (name === 'Сводка' || name === 'Аналитика' || name === 'Ответы (2)') {
        await visible(page.getByRole('tabpanel').getByRole('status'));
      }
    }
    pending.resolve();
    await visible(page.getByRole('tabpanel').locator('.survey-basis'));
    const added = await page.evaluate(() => history.length) - historyStart;
    assert(added === tabs.length, `Expected one history entry per click, got ${added} for ${tabs.length} clicks`);
    await page.goBack();
    await visible(page.getByRole('tab', { name: 'Вопросы', selected: true }));
    assert(errors.length === 0, errors.join('; '));
    console.log('PASS: stable survey breadcrumbs and tab switching with pending analytics');
  } else if (platform) {
    await page.goto(`${origin}/surveys`);
    await visible(page.getByRole('heading', { name: 'Создайте опрос с помощью ИИ', level: 1 }));
    await visible(page.getByRole('link', { name: project.name, exact: true }).first());
    assert(await page.locator('.app-home-surface').count() === 0, 'Platform keeps its existing survey page');
    assert(await page.locator('.app-surveys-shell').count() === 0, 'Platform keeps its existing shell');
    await page.goto(`${origin}/`);
    await page.waitForURL('**/requests');
    assert(await page.locator('.app-surveys-shell').count() === 0, 'Platform landing remains requests');
    console.log('PASS: full platform preserves survey page, shell and root redirect.');
  } else {
  await page.goto(`${origin}/surveys`);
  await visible(page.getByRole('heading', { name: /^(Доброе утро|Добрый день|Добрый вечер), Анна!$/, level: 3 }));
  await visible(page.getByRole('link', { name: survey.name, exact: true }));
  assert(await page.locator('header.app-content-header').count() === 1, 'Home has the same header as other pages');
  assert(await page.locator('aside .workspace-switcher').count() === 1, 'Workspace belongs in the sidebar');
  assert(await page.locator('aside.app-sidebar').count() === 1, 'Home must have a permanent desktop sidebar');
  assert(await page.getByRole('button', { name: 'Новый тест', exact: true }).count() === 1, 'Home must have one creation menu');
  assert(templateLoads === 0, 'Templates are loaded only in surveys');
  await screenshot('home-desktop');
  // New dashboard flows use the same isolated fixtures as the editor regression checks.
  await page.getByRole('button', { name: 'Поиск в команде', exact: true }).click();
  await page.getByRole('textbox', { name: 'Поиск проектов и тестов' }).fill('  ДОСТАВКИ ');
  await page.getByRole('dialog').getByRole('button', { name: /Опыт доставки/ }).waitFor();
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Поиск в команде');
  extraSurveys = Array.from({ length: 24 }, (_, i) => ({ ...survey, id: `extra-${String(i).padStart(2, '0')}`, name: `Анкета ${String(i).padStart(2, '0')}`, updated_at: '2026-11-11T10:00:00Z' }));
  extraSurveys.push({ ...survey, id: 'other-author', name: 'Тест коллеги', updated_at: '2026-11-12T10:00:00Z', author: { ...survey.author, id: 'other' } });
  extraSurveys.push({ ...survey, id: 'archive', name: 'Архивная анкета', status: 'archived' });
  await page.reload();
  await visible(page.getByRole('link', { name: 'Тест коллеги', exact: true }));
  const recentRows = page.locator('.app-home-card .app-research-row');
  assert(await recentRows.count() === 3, 'Home shows the three most recent studies');
  const recentTest = recentRows.first();
  await visible(recentTest.getByText(project.name, { exact: true }));
  await visible(recentTest.getByTitle('Опрос', { exact: true }));
  const cardStyle = row => row.evaluate(el => {
    const { height, borderRadius, padding } = getComputedStyle(el);
    return [height, borderRadius, padding].join(' ');
  });
  const recentStyle = await cardStyle(recentTest);
  assert((await recentRows.nth(1).innerText()).includes('Анкета 00'), 'Equal update times use stable id ordering');
  assert(await page.locator('.app-home-card .app-research-rows').evaluate(list => getComputedStyle(list).rowGap === '4px'),
    'Recent studies use the compact gap');
  const moreLinks = page.locator('.app-home-more a');
  assert(await moreLinks.evaluateAll(links => links.length === 2 && links.every(link =>
    link.offsetHeight === 44 && getComputedStyle(link).fontSize === '14px')),
    'Both home sections use 44px buttons with 14px labels');
  await page.getByRole('link', { name: 'Посмотреть все тесты' }).click();
  await page.waitForURL('**/surveys/studies?scope=team');
  await page.getByRole('heading', { name: 'Тесты', exact: true }).waitFor();
  await page.waitForFunction(() => document.querySelectorAll('.app-research-table tbody tr, .app-research-row').length === 20);
  assert(await page.locator('.app-research-table tbody tr, .app-research-row').count() === 20, 'Full list paginates at twenty');
  const firstTest = page.locator('.app-research-row').first();
  assert(await cardStyle(firstTest) === recentStyle, 'Home and studies use the same test card');
  const testName = await firstTest.getByText('Тест коллеги', { exact: true }).boundingBox();
  const projectLabel = await firstTest.getByText(project.name, { exact: true }).boundingBox();
  assert(testName.x === projectLabel.x && testName.y < projectLabel.y, 'Project aligns under the test name');
  assert(await firstTest.locator('.lucide-folder').count() === 0, 'No folder icon in the studies list');
  await screenshot('studies-desktop');
  const listViewport = page.locator('.app-research-rows').locator('..');
  const checkListFades = async (top, bottom) => {
    await page.waitForFunction(([above, below]) => {
      const style = getComputedStyle(document.querySelector('.app-studies-list'));
      return style.maskImage.includes('linear-gradient')
        && (parseFloat(style.getPropertyValue('--fade-top')) > 0) === above
        && (parseFloat(style.getPropertyValue('--fade-bottom')) > 0) === below;
    }, [top, bottom]);
  };
  await checkListFades(false, true);
  const studiesToolbar = page.getByRole('group', { name: 'Фильтры тестов' });
  const titleY = async () => (await page.getByRole('heading', { name: 'Тесты', exact: true }).boundingBox()).y;
  const beforeScroll = [await titleY(), (await studiesToolbar.boundingBox()).y];
  await page.locator('.app-research-row').first().hover();
  await page.mouse.wheel(0, 160);
  await checkListFades(true, true);
  await page.mouse.wheel(0, 1800);
  await checkListFades(true, false);
  assert(await titleY() === beforeScroll[0] && (await studiesToolbar.boundingBox()).y === beforeScroll[1],
    'Only the list scrolls, leaving the studies title and toolbar in place');
  await page.getByRole('link', { name: '2', exact: true }).click();
  await page.locator('[aria-label="Страницы списка"] [aria-current="page"]').filter({ hasText: /^2$/ }).waitFor();
  assert(await listViewport.evaluate(element => element.scrollTop === 0), 'Next page starts at the top');
  await page.reload();
  assert(new URL(page.url()).searchParams.get('page') === '2', 'Pagination survives reload');
  await page.getByRole('textbox', { name: 'Поиск теста по названию' }).fill('Анкета 23');
  await page.keyboard.press('Escape');
  await visible(page.getByRole('link', { name: 'Анкета 23', exact: true }));
  await page.waitForFunction(() => document.querySelectorAll('.app-research-table tbody tr, .app-research-row').length === 1);
  assert(await page.locator('.app-research-table tbody tr, .app-research-row').count() === 1, 'Search filters the full list');
  await checkListFades(false, false);
  await page.reload();
  const studiesSearch = page.getByPlaceholder('Введите название теста...');
  assert(await studiesSearch.inputValue() === 'Анкета 23', 'Search survives reload');
  const studyProjectFilter = page.getByRole('combobox', { name: 'Проект', exact: true });
  const studyStatusFilter = page.getByRole('combobox', { name: 'Статус', exact: true });
  await studyProjectFilter.click();
  await page.getByRole('option', { name: project.name, exact: true }).click();
  await studyStatusFilter.click();
  await page.getByRole('option', { name: 'В архиве', exact: true }).click();
  await page.waitForURL((url) => url.searchParams.get('project') === project.id && url.searchParams.get('status') === 'archived' && url.searchParams.get('q') === 'Анкета 23');
  await studiesSearch.fill('');
  await visible(page.getByRole('link', { name: 'Архивная анкета', exact: true }));
  assert(await page.locator('.app-research-table tbody tr, .app-research-row').count() === 1, 'Archive requires explicit filter');
  await studyProjectFilter.click();
  await page.getByRole('option', { name: 'Все проекты', exact: true }).click();
  await studyStatusFilter.click();
  await page.getByRole('option', { name: 'Все, кроме архива', exact: true }).click();
  await page.waitForURL((url) => url.searchParams.get('scope') === 'team' && !url.searchParams.has('project') && !url.searchParams.has('status'));
  await page.getByRole('link', { name: 'Архивная анкета', exact: true }).waitFor({ state: 'hidden' });
  extraSurveys = [];
  await page.goto(`${origin}/surveys/templates`);
  await visible(page.getByRole('button', { name: /Лояльность клиентов — NPS/ }));
  assert(await page.getByRole('region', { name: 'Шаблоны опросов' }).getByRole('button').count() === templates.length, 'All templates are listed');
  await screenshot('templates-desktop');
  await page.getByRole('button', { name: /Лояльность клиентов — NPS/ }).click();
  const preview = page.getByRole('dialog', { name: 'Лояльность клиентов — NPS' });
  await visible(preview.getByText('Готовая анкета', { exact: true }));
  await visible(preview.getByRole('heading', { name: 'Вопросы', exact: true }));
  await visible(preview.getByText('Удобна ли доставка?', { exact: false }));
  assert(await preview.locator('input, [role=combobox]').count() === 0, 'Template preview shows read-only content');
  const createTemplate = preview.getByRole('button', { name: 'Создать опрос', exact: true });
  assert(templateCalls === 0 && createCalls === 0, 'Preview does not create a survey');
  failTemplate = true;
  await createTemplate.click();
  await visible(preview.getByText(/Не удалось создать опрос/));
  await visible(preview.getByText('Удобна ли доставка?', { exact: false }));
  failTemplate = false;
  await createTemplate.click();
  await visible(page.getByRole('textbox', { name: 'Редактирование опроса' }));
  assert(page.url().includes('/surveys/template-created/edit'), 'Template opens the real saved editor');
  assert(requestedProject === undefined && templateCreated.name === 'Лояльность клиентов — NPS' && templateCreated.project_id === project.id, 'Creation uses the template title and default project');
  assert(templateCalls === 2 && aiCalls === 0, 'Template retry succeeds without AI');
  for (const slug of ['first-survey', 'results', 'publication', 'team', 'methodologies']) {
    await page.goto(`${origin}/surveys/resources/${slug}`);
    await visible(page.locator('.app-resource-article h1'));
  }
  await page.goto(`${origin}/surveys/resources/missing`);
  await visible(page.getByText('Материал не найден').last());
  org.my_role = 'reader';
  await page.goto(`${origin}/surveys/templates`);
  await page.getByRole('button', { name: /Лояльность клиентов — NPS/ }).click();
  await visible(page.getByRole('dialog'));
  assert(await page.getByRole('dialog').getByRole('button', { name: 'Создать опрос', exact: true }).count() === 0, 'Reader previews templates without creation');
  org.my_role = 'owner';
  for (const error of [{ status: 403 }, { status: 404, detail: 'organization_not_found' }, { status: 500 }]) {
    catalogError = error;
    await page.goto(`${origin}/surveys`);
    await visible(page.getByText('Не удалось загрузить тесты', { exact: true }));
  }
  assert(legacyCatalogRequests.length === 0, 'Access, domain and server errors must not use the legacy catalog');
  catalogError = { status: 404, detail: 'Not Found' };
  await page.getByRole('button', { name: 'Повторить', exact: true }).click();
  await visible(page.getByRole('link', { name: survey.name, exact: true }));
  assert(legacyCatalogRequests.length === 1 && legacyCatalogRequests[0].get('organization_id') === org.id
    && legacyCatalogRequests[0].get('include_archived') === 'true', 'Missing research route preserves team and archive filters');
  catalogError = undefined;
  await page.reload();
  await visible(page.getByRole('link', { name: survey.name, exact: true }));
  assert(legacyCatalogRequests.length === 1, 'Updated API uses the full research catalog again');
  await page.goto(`${origin}/surveys/projects`);
  await visible(page.getByRole('heading', { name: 'Проекты', exact: true }));
  await page.getByRole('button', { name: 'Новый проект', exact: true }).click();
  const newProjectName = page.getByRole('textbox', { name: 'Название', exact: true });
  await newProjectName.fill('  АБ  ');
  await newProjectName.press('Enter');
  await visible(page.getByText('Минимум 3 символа', { exact: true }));
  assert(projectList.length === 1, 'Whitespace cannot pad a short project name');
  await page.getByRole('textbox', { name: 'Название', exact: true }).fill('Тестовый проект');
  await page.getByRole('dialog').getByRole('button', { name: 'Создать', exact: true }).click();
  await visible(page.getByRole('link', { name: 'Тестовый проект', exact: true }));
  await page.getByRole('button', { name: 'Действия с проектом «Тестовый проект»', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Изменить', exact: true }).click();
  await page.getByRole('textbox', { name: 'Название', exact: true }).fill('Переименованный проект');
  await page.getByRole('dialog').getByRole('button', { name: 'Сохранить', exact: true }).click();
  await visible(page.getByRole('link', { name: 'Переименованный проект', exact: true }));
  await page.goto(`${origin}/surveys`);
  await openRowMenu();
  await page.getByRole('menuitem', { name: 'Переместить в проект', exact: true }).click();
  await page.getByRole('dialog').getByRole('combobox').click();
  await page.getByRole('option', { name: 'Переименованный проект', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Переместить', exact: true }).click();
  await visible(page.getByRole('link', { name: 'Переименованный проект', exact: true }));
  assert(survey.project_id === 'new-project', 'Move persists through the API');
  survey = { ...survey, project_id: project.id, project_name: project.name };
  await page.goto(`${origin}/surveys/projects`);
  await page.getByRole('button', { name: 'Действия с проектом «Переименованный проект»', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Удалить', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Удалить', exact: true }).click();
  await page.getByRole('link', { name: 'Переименованный проект', exact: true }).waitFor({ state: 'hidden' });
  assert(projectList.length === 1, 'Empty project deletion persists');
  await page.goto(`${origin}/surveys`);
  await openRowMenu();
  await page.getByRole('menuitem', { name: 'Архивировать', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Отмена', exact: true }).click();
  assert(survey.status === 'draft', 'Cancelling archive preserves status');
  await openRowMenu();
  await page.getByRole('menuitem', { name: 'Архивировать', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Архивировать', exact: true }).click();
  await page.getByRole('link', { name: 'Опыт доставки', exact: true }).waitFor({ state: 'hidden' });
  assert(survey.status === 'archived', 'Archive persists through the API');
  survey = { ...survey, status: 'draft' };
  await page.reload();
  await visible(page.getByRole('link', { name: 'Опыт доставки', exact: true }));
  delayCatalog = true;
  await page.evaluate(() => window.dispatchEvent(new Event('surveys:changed')));
  for (let attempt = 0; !oldCatalogPending && attempt < 20; attempt++) await new Promise((resolve) => setTimeout(resolve, 20));
  assert(oldCatalogPending, 'Race test must have an outstanding previous-workspace request');
  await openWorkspace();
  await page.getByRole('menuitem', { name: /Другая команда/ }).click();
  await visible(page.getByText('Тестов пока нет или они не соответствуют фильтрам'));
  await page.waitForTimeout(700);
  assert(await page.getByRole('link', { name: survey.name, exact: true }).count() === 0, 'Late previous-workspace response is ignored');
  delayCatalog = false;
  await openWorkspace();
  await page.getByRole('menuitem', { name: /Продуктовая команда/ }).click();
  await visible(page.getByRole('link', { name: survey.name, exact: true }));
  console.log('Dashboard search, filters, pagination, templates, resources, project actions, archive and workspace race passed');
  for (const scheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: scheme });
    await visible(page.locator(`html[data-theme="${scheme}"]`));
    for (const width of [1920, 1440, 1024, 768, 390]) {
      await page.setViewportSize({ width, height: 1200 });
      await visible(page.getByRole('heading', { name: /^(Доброе утро|Добрый день|Добрый вечер), Анна!$/, level: 3 }));
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No horizontal overflow: ${scheme} ${width}`);
      if (width < 768) {
        const rows = page.getByRole('list', { name: 'Тесты' }).getByRole('listitem');
        await visible(rows.first());
        assert(await rows.evaluateAll(items => items.every(node => node.getBoundingClientRect().right <= innerWidth)), 'Mobile cards fit the viewport');
      }
      await screenshot(`populated-home-${scheme}-${width}`);
    }
  }
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 1440, height: 1000 });
  console.log('Home and workspace header passed');
  await page.getByRole('link', { name: survey.name, exact: true }).click();
  await visible(page.getByRole('tab', { name: 'Настройки', exact: true }));
  // The global actions stay in the header on every tab
  for (const tab of ['Вопросы', 'Сводка', 'Ответы (2)', 'Аналитика', 'Настройки']) {
    await page.getByRole('tab', { name: tab, exact: true }).click();
    await visible(page.getByRole('button', { name: 'Редактировать', exact: true }));
    await visible(page.getByRole('button', { name: 'Поделиться', exact: true }));
  }
  await page.getByRole('tab', { name: 'Вопросы', exact: true }).click();
  await page.getByRole('button', { name: 'Свернуть навигацию' }).click();
  assert(await page.locator('.app-shell-grid--collapsed').count() === 1, 'Desktop navigation must collapse');
  await page.getByRole('button', { name: 'Рабочее пространство', exact: true }).click();
  await visible(page.getByRole('menuitem', { name: /Продуктовая команда/ }));
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Развернуть навигацию' }).click();
  assert(await page.locator('.survey-ai-dock').count() === 0, 'AI must start closed');
  await visible(page.getByRole('button', { name: 'Вернуться к проекту', exact: true }));
  await visible(page.locator('.app-route-breadcrumbs').getByText(survey.name, { exact: true }));
  await page.getByRole('button', { name: 'Спросить ИИ', exact: true }).click();
  await visible(page.locator('.survey-ai-dock'));
  await page.getByRole('button', { name: 'Закрыть ИИ-помощника' }).click();
  assert(await page.evaluate(() => document.activeElement?.hasAttribute('data-ai-toggle')), 'Closing the AI returns focus to its button');
  await page.getByRole('tab', { name: 'Настройки', exact: true }).click();
  await visible(page.getByRole('button', { name: 'Опубликовать опрос', exact: true }));
  failPublish = true;
  await page.getByRole('button', { name: /Опубликовать опрос/ }).click();
  await visible(page.getByText('Не удалось изменить статус', { exact: true }));
  assert(survey.status === 'draft', 'Failed publication must retain draft status');
  failPublish = false;
  await page.getByRole('button', { name: /Опубликовать опрос/ }).click();
  await visible(page.getByLabel('Ссылка для респондентов'));
  assert(survey.status === 'open', 'Publication must update the real status');
  await page.getByRole('button', { name: 'Остановить приём ответов', exact: true }).click();
  await visible(page.getByRole('alertdialog', { name: 'Остановить приём ответов?' }));
  await page.getByRole('button', { name: 'Продолжить сбор', exact: true }).click();
  await page.getByRole('alertdialog', { name: 'Остановить приём ответов?' }).waitFor({ state: 'hidden' });
  assert(survey.status === 'open', 'Cancelling stop must preserve collection');
  await screenshot('publication-desktop');
  console.log('Publication error/retry and stop confirmation passed');
  // The summary links to question-level analytics.
  await page.getByRole('tab', { name: 'Сводка', exact: true }).click();
  await visible(page.getByText('Мнения о доставке разделились'));
  await page.getByRole('button', { name: question.label, exact: true }).click();
  await visible(page.locator('#question-q-one'));
  assert(page.url().includes('/results/questions#question-q-one'), 'Evidence must lead to question aggregates');
  await screenshot('question-evidence-desktop');
  console.log('Insight evidence navigation passed');
  await page.goto(`${origin}/surveys/create?project=${project.id}`);
  await visible(page.getByRole('textbox', { name: 'Новый опрос' }));
  await aiInput.fill('Помоги исследовать опыт доставки');
  await page.getByRole('button', { name: 'Отправить', exact: true }).click();
  await visible(page.getByRole('button', { name: 'Применить изменения' }));
  assert(createCalls === 0, 'Generating a proposal must not create a survey');
  await page.getByRole('button', { name: 'Применить изменения' }).click();
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await visible(page.getByRole('heading', { name: 'Новый опрос об опыте' }));
  await page.reload();
  await visible(page.getByRole('heading', { name: 'Новый опрос об опыте' }));
  assert(aiCalls === 1, 'Reload must recover the draft without regenerating it');
  await page.getByRole('button', { name: 'Редактировать', exact: true }).click();
  await visible(page.getByRole('textbox', { name: 'Редактирование опроса' }));
  console.log('AI draft recovery and editor handoff passed');
  assert(createCalls === 1, 'AI handoff must create exactly one survey');
  await visible(page.getByText('Черновик готов. Проверьте его в конструкторе.', { exact: true }));
  await aiInput.fill('Сделай вопрос нейтральным');
  await page.getByRole('button', { name: 'Отправить', exact: true }).click();
  await visible(page.getByRole('button', { name: 'Применить изменения' }));
  await screenshot('ai-proposal-desktop');
  assert(await page.getByPlaceholder('Название опроса').inputValue() === 'Новый опрос об опыте', 'Proposal must not auto-apply');
  await page.getByRole('button', { name: 'Применить изменения' }).click();
  assert(await page.getByPlaceholder('Название опроса').inputValue() === 'Уточнённый опрос', 'Apply must update the structured editor');
  await page.getByRole('button', { name: 'Отменить изменения', exact: true }).click();
  assert(await page.getByPlaceholder('Название опроса').inputValue() === 'Новый опрос об опыте', 'Undo must restore the draft');
  await page.getByPlaceholder('Название опроса').fill('Несохранённая работа');
  await page.getByRole('tab', { name: 'Настройки', exact: true }).click();
  const unsavedDialog = page.getByRole('alertdialog', { name: 'Оставить несохранённые изменения?' });
  await visible(unsavedDialog);
  await unsavedDialog.getByRole('button', { name: 'Остаться', exact: true }).click();
  await unsavedDialog.waitFor({ state: 'hidden' });
  assert(await page.getByPlaceholder('Название опроса').inputValue() === 'Несохранённая работа', 'Cancelling navigation must keep edits');
  await screenshot('builder-desktop');
  acceptNativeDialogs = false;
  await openWorkspace();
  await page.getByRole('menuitem', { name: /Другая команда/ }).click();
  assert(await page.evaluate(() => localStorage.getItem('active_organization_id')) === org.id, 'Cancelling workspace switch must preserve the context');
  assert(await page.getByPlaceholder('Название опроса').inputValue() === 'Несохранённая работа', 'Cancelling workspace switch must keep edits');
  acceptNativeDialogs = true;
  await page.getByRole('button', { name: 'Сохранить', exact: true }).click();
  await visible(page.getByRole('heading', { name: 'Несохранённая работа' }));
  assert(survey.name === 'Несохранённая работа', 'Save must persist through the API');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('tab', { name: 'Настройки', exact: true }).click();
  await page.getByRole('button', { name: 'Опубликовать опрос', exact: true }).click();
  await visible(page.getByLabel('Ссылка для респондентов'));
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'Mobile must not overflow');
  await screenshot('publication-mobile');
  org.my_role = 'reader';
  // The old link of «ИИ-инсайты» opens «Сводка».
  await page.goto(`${origin}/surveys/${survey.id}/results/insights`);
  await visible(page.getByText('Мнения о доставке разделились'));
  assert(await page.getByRole('button', { name: 'Обновить', exact: true }).count() === 0, 'Reader must not run AI generation');
  assert(await page.getByRole('button', { name: 'Спросить ИИ', exact: true }).count() === 0, 'Reader must not open AI');
  org.my_role = 'owner';
  failResults = true;
  await page.goto(`${origin}/surveys/${survey.id}/publication`);
  await visible(page.getByRole('heading', { name: 'Приём ответов открыт' }));
  await page.goto(`${origin}/surveys/create?mode=manual`);
  await visible(page.getByPlaceholder('Название опроса'));
  assert(await aiInput.count() === 0, 'Manual creation must start without AI');
  await page.getByPlaceholder('Название опроса').fill('Тест вручную');
  // The phone switches teams in a bottom sheet, not a menu
  await openWorkspace();
  await page.getByRole('dialog', { name: 'Команды' }).getByRole('button', { name: /Другая команда/ }).click();
  await visible(page.getByRole('heading', { name: /^(Доброе утро|Добрый день|Добрый вечер), Анна!$/, level: 3 }));
  assert(await page.evaluate(() => localStorage.getItem('active_organization_id')) === team.id, 'Confirmed switch must select the new workspace');
  assert(await page.getByRole('link', { name: project.name, exact: true }).count() === 0, 'Previous workspace projects must be cleared');
  for (const width of [390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.getByRole('heading', { name: /^(Доброе утро|Добрый день|Добрый вечер), Анна!$/, level: 3 }).waitFor();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `No overflow at ${width}px`);
    await screenshot(`home-light-${width}`);
  }
  await page.emulateMedia({ colorScheme: 'dark' });
  await visible(page.locator('html[data-theme="dark"]'));
  await screenshot('home-dark-desktop');
  assert(await page.locator('.app-home-banner h3').evaluate((node) => getComputedStyle(node).color !== 'rgb(0, 0, 0)'), 'Dark theme greeting uses readable foreground');
  await page.goto(`${origin}/surveys/studies`);
  await page.getByRole('heading', { name: 'Тесты', exact: true }).waitFor();
  await screenshot('studies-dark-desktop');
  for (const width of [390, 768]) {
    await page.setViewportSize({ width, height: 900 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `Studies: no overflow at ${width}px`);
    await screenshot(`studies-dark-${width}`);
  }
  assert(errors.length === 0, `Browser errors: ${errors.join('; ')}`);
  console.log('PASS: home, collapse, sidebar navigation, AI toggle, publication error/retry, stop confirmation, insight evidence, AI draft recovery/handoff, proposal/apply/undo, unsaved guard, save, mobile layout, reader permissions, results failure isolation, manual creation and guarded workspace switching.');
  console.log(`Screenshots: ${output}`);
  }
} catch (error) {
  await screenshot('failure');
  console.error('Visible page:', await page.locator('body').innerText());
  console.error('Browser errors:', errors);
  console.error('Buttons:', await page.getByRole('button').allTextContents());
  console.error('Accessibility snapshot:', await page.locator('body').ariaSnapshot());
  throw error;
} finally { server?.kill(); await browser.close(); }
