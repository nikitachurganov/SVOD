/** Browser smoke test against isolated API fixtures; never contacts or mutates the real backend.
 * Build surveys first. Set PLAYWRIGHT_MODULE_PATH if Playwright is provided outside this repo.
 */
import { createRequire } from 'node:module';
import { mkdir, readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({ headless: true, ...(process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : {}) });
const platform = process.env.RESEARCH_APP_MODE === 'platform';
const origin = process.env.RESEARCH_TEST_URL || 'http://127.0.0.1:5177';
const server = process.env.RESEARCH_TEST_URL ? null : spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', platform ? 'dist' : 'dist-surveys', '--host', '127.0.0.1', '--port', '5177', '--strictPort'], { stdio: 'ignore', windowsHide: true });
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
let readonly = false;
let failResults = false;
let failPublish = false;
let aiCalls = 0;
let createCalls = 0;
let templateCalls = 0;
let templateCreated = null;
let failTemplate = false;
let failHome = false;
let extraSurveys = [];
let projectList = [project];
let delayCatalog = false;
let oldCatalogPending = false;
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
// The research card with six tabs is the new design; DesignGuard keeps it only for an application administrator
await context.addInitScript(() => { localStorage.setItem('access_token', 'fixture-only'); localStorage.setItem('active_organization_id', 'team-one'); localStorage.setItem('svod.design', 'new'); localStorage.setItem('svod.design-update-seen:v1:tester', '1'); localStorage.setItem('svod.release-announcement-seen:mcp-2026-12-11:tester', '1'); });
await context.route('**/*', async (route) => {
  const request = route.request();
  if (!['xhr', 'fetch'].includes(request.resourceType())) {
    const requestUrl = new URL(request.url());
    if (requestUrl.origin !== origin) return route.abort();
    const pathname = requestUrl.pathname;
    const file = resolve('dist', '.' + (extname(pathname) ? pathname : '/index.html'));
    try { return await route.fulfill({ body: await readFile(file), contentType: ({ '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' })[extname(file)] || 'application/octet-stream' }); }
    catch { return route.fulfill({status:404}); }
  }
  const url = new URL(request.url());
  const path = url.pathname.replace(/^.*?(?=\/(?:auth|organizations|surveys|survey-projects|survey-templates|billing|notifications|methodologies)(?:\/|$))/, '');
  const method = request.method();
  const reply = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
  if (path === '/auth/me') return reply({ id: 'tester', firstName: 'Анна', lastName: 'Исследователь', email: 'test@example.invalid', emailVerified: true, createdAt: timestamp, role: 'admin' });
  if (path === '/organizations/default') return reply({ ...org, my_role: readonly ? 'reader' : 'owner' });
  if (path === '/organizations/my') return reply([{ ...org, my_role: readonly ? 'reader' : 'owner' }, team]);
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
    survey = { ...survey, ...body, id: 'created-study', project_id: body.project_id || project.id, questions_count: 1 };
    return reply(survey);
  }
  if (path === '/surveys/from-template' && method === 'POST') {
    templateCalls++;
    if (failTemplate) return reply({ detail: 'fixture_failure' }, 500);
    const body = request.postDataJSON();
    assert(body.project_id === undefined, 'Template creation lets the server select the default project');
    templateCreated = { ...survey, ...body, project_id: project.id, project_name: project.name, id: 'template-created', status: 'draft', responses_count: 0 };
    return reply(templateCreated, 201);
  }
  if (path === '/surveys') {
    const snapshot = url.searchParams.get('organization_id') === team.id ? [] : [survey, ...extraSurveys];
    if (delayCatalog && url.searchParams.get('organization_id') === org.id) {
      oldCatalogPending = true;
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
    return failHome ? reply({ detail: 'fixture_failure' }, 500) : reply(snapshot);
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
  if (path === '/survey-templates') return reply(templates);
  if (path.startsWith('/survey-templates/')) return reply({ ...templates.find((item) => path.endsWith(item.id)), pages: survey.pages, methodology_meta: {} });
  if (path === '/methodologies') return reply({ version: '1', categories: [], methodologies: [] });
  // Unknown API endpoints are refused, so fixture omissions cannot reach live data.
  if (/^\/(auth|organizations|surveys|survey-projects|survey-templates|billing|notifications|methodologies)(\/|$)/.test(path)) return reply({ detail: 'unhandled_fixture', path }, 404);
  return route.abort();
});
const page = await context.newPage();
let acceptNativeDialogs = true;
page.on('dialog', (dialog) => acceptNativeDialogs ? dialog.accept() : dialog.dismiss());
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const visible = async (locator) => { await locator.waitFor({ state: 'visible', timeout: 20000 }); };
// The team switcher: in the sidebar, or in the bottom bar on a phone
const openWorkspace = async () => page.getByRole('button', { name: 'Рабочее пространство', exact: true }).click();
const screenshot = async (name) => page.screenshot({ path: join(output, `${name}.png`), fullPage: true, animations: 'disabled' });
try {
  await page.goto(origin + '/surveys');
  await visible(page.getByRole('button', {name:'Новое исследование',exact:true}));
  await page.getByRole('button',{name:'Поиск в команде',exact:true}).click();
  await page.getByRole('textbox',{name:'Поиск проектов и исследований'}).fill('доставки');
  const result=page.getByRole('dialog').getByRole('button',{name:/Опыт доставки/});
  await visible(result); assert(await result.getAttribute('data-slot')==='button','Search uses catalog button');
  await result.click();
  await visible(page.getByRole('tab',{name:'Форма',exact:true}));
  const ai=page.locator('[data-ai-toggle]').filter({visible:true});
  await ai.click(); await visible(page.locator('.survey-ai-dock'));
  assert(await ai.getAttribute('aria-pressed')==='true','AI toggle active');
  await page.getByRole('button',{name:'Закрыть ИИ-помощника'}).click();
  assert(await ai.getAttribute('aria-pressed')==='false','AI toggle inactive');
  assert(await page.evaluate(()=>document.activeElement?.hasAttribute('data-ai-toggle')),'AI returns keyboard focus');
  await page.getByRole('button',{name:'Поделиться',exact:true}).click();
  await visible(page.getByRole('dialog')); await screenshot('share-buttons-desktop');
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Редактировать',exact:true}).click();
  await page.getByRole('button',{name:'Открыть редактор',exact:true}).click();
  await visible(page.getByRole('button',{name:'ИИ-конструктор',exact:true}));
  const builderAi=page.getByRole('button',{name:'ИИ-конструктор',exact:true});
  assert(await builderAi.getAttribute('data-slot')==='button','Builder uses catalog AI button');
  await builderAi.click(); await screenshot('builder-buttons-desktop');
  await page.goto(origin+'/surveys');
  await page.getByRole('button',{name:'Новое исследование',exact:true}).click();
  await visible(page.getByRole('dialog',{name:'Новое исследование'}));
  await screenshot('create-buttons-desktop'); await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Свернуть навигацию'}).click();
  await page.getByRole('button',{name:'Развернуть навигацию'}).click();
  for(const width of [390,768]) {
    await page.setViewportSize({width,height:844});
    await page.goto(origin+'/surveys');
    await visible(page.getByRole('button',{name:'Открыть меню профиля',exact:true}));
    await page.getByRole('button',{name:'Открыть меню профиля',exact:true}).click();
    await screenshot('profile-buttons-'+width);
    await page.keyboard.press('Escape');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No horizontal overflow '+width);
    await page.getByRole('button',{name:'Новое исследование',exact:true}).first().click();
    await visible(page.getByRole('dialog',{name:'Новое исследование'}));
    await screenshot('create-buttons-'+width);
    await page.keyboard.press('Escape');
  }
  assert(errors.length===0,'No runtime errors: '+errors.join(';'));
  console.log('PASS: search results, AI open/close/focus, sharing, editor AI, creation dialog, sidebar, profile and mobile menus; no runtime errors or page overflow.');
} catch(error) { await screenshot('buttons-failure'); console.log('URL',page.url()); console.log(await page.locator('body').innerText()); console.log('Runtime errors',errors); throw error; } finally { await browser.close(); }
