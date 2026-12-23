/** Local browser acceptance against fixtures. No request goes to an actual service. */
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { strict as assert } from 'node:assert';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROME_EXECUTABLE, headless: true });
const server = createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  const root = resolve(path.startsWith('/sb/') ? 'storybook-static' : 'dist-surveys');
  const file = resolve(root, '.' + path.replace(/^\/sb\//, '/'));
  if (!file.startsWith(root + sep)) {
    res.writeHead(404);
    res.end();
    return;
  }
  try {
    const contents = await readFile(extname(file) ? file : resolve(root, 'index.html'));
    res.setHeader(
      'content-type',
      {
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.json': 'application/json',
        '.svg': 'image/svg+xml',
        '.woff2': 'font/woff2',
      }[extname(file)] || 'text/html',
    );
    res.end(contents);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = 'http://127.0.0.1:' + server.address().port;
const date = '2026-12-16T08:30:00Z';
const payment = {
  id: 'a913',
  status: 'succeeded',
  payer_name: 'Анна Иванова',
  payer_email: 'anna@example.org',
  user_id: 'abc',
  term: 'month',
  plan_code: 'plus',
  seats: 3,
  amount_kopecks: 150000,
  refunded_kopecks: 40000,
  currency: 'RUB',
  paid_at: date,
  created_at: date,
  applied_at: date,
  organization: 'Север',
  requests: [],
  checks: [],
  refunds: [],
  can_request_refund: true,
};
const org = { id: 'abc', name: 'Север', my_role: 'owner', owner_user_id: 'tester', members_count: 1 };
const empty = { items: [], total: 0, page: 1, page_size: 25 };
const viewCalls = [];
const customer = {
  id: 'abc', first_name: 'Анна', last_name: 'Иванова', email: 'anna@example.org',
  role: 'user', is_active: true, ai_enabled: true, created_at: date, plan_code: 'start',
  subscription_status: 'active', surveys_count: 1, responses_count: 1, ai_tokens_used: 0, ai_tokens_max: 100,
};
const metric = { used: 1, max: 100 };
const survey = {
  id: 'c1', name: 'Тест Анны', status: 'draft', project_id: 'b1', project_name: 'Проект Анны',
  organization_id: 'a1', questions_count: 12, responses_count: 1, public_token: '', methodology_names: [],
  description: '', created_at: date, updated_at: date, author: customer,
  pages: Array.from({ length: 12 }, (_, i) => ({
    id: 'p' + i, title: 'Страница ' + (i + 1),
    fields: [{ id: i ? 'q' + i : 'q', type: 'longText', label: i ? 'Вопрос ' + (i + 1) : 'Ваш отзыв' }],
  })),
};
const feedback = 'Удобно выбирать дату доставки';
const response = {
  id: 'd1', number: 1, submitted_at: date, duration_seconds: 31, quality_status: 'ok',
  answers: { q: feedback }, preview: [{ kind: 'text', label: 'Ваш отзыв', text: feedback }],
};
let teamMode = true;
let submitted = 0;
const ticket = {
  id: 'a712',
  number: 1042,
  version: 1,
  submitted_at: date,
  status: 'new',
  reason: 'duplicate',
  payment,
  events: [],
};
try {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 850 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await ctx.addInitScript(() => {
    localStorage.setItem('access_token', 'demo');
    localStorage.setItem('svod.design', 'new');
  });
  await ctx.route('**/*', (route) => {
    const req = route.request();
    if (!req.url().startsWith(origin + '/')) return route.abort();
    if (!['xhr', 'fetch'].includes(req.resourceType()) || req.url().includes('/sb/')) return route.continue();
    const p = new URL(req.url()).pathname.replace(/^\/api/, '');
    const reply = (json) => route.fulfill({ json });
    if (new URL(req.frame().url()).pathname === '/support-view') viewCalls.push(p);
    if (p === '/admin/users') return reply({ ...empty, items: [customer], total: 1 });
    if (p === '/admin/users/abc') return reply({
      user: customer, subscription: { plan_code: 'start', status: 'active' },
      usage: { ai_tokens: metric, responses: metric, active_surveys: metric, projects: metric, ai_cost_usd_30d: 0 },
      events: [], ai_usage: [], plan_requests: [], payments: [], teams: [],
    });
    if (p === '/auth/me')
      return reply({
        id: 'tester',
        firstName: 'Андрей',
        lastName: 'Тест',
        email: 'demo@example.org',
        emailVerified: true,
        createdAt: date,
        role: 'admin',
      });
    if (p === '/organizations/default') return reply(org);
    if (p === '/organizations/my') return reply([org]);
    if (p === '/billing/plans') return reply({ plans: [], payments_enabled: false });
    if (p === '/billing/subscription')
      return reply({
        billing_enabled: true,
        enforced: false,
        plan: { code: 'start', title: 'Старт', limits: {}, features: [] },
        current_period_end: date,
        usage: {
          ai_tokens: { used: 0, max: 10000 },
          responses: { used: 0, max: 10 },
          active_surveys: { used: 0, max: 10 },
          projects: { used: 0, max: 10 },
          locked_responses: 0,
          ai_extra_tokens: 0,
        },
      });
    if (p === '/billing/teams/abc')
      return reply(
        teamMode
          ? {
              organization_id: 'abc',
              plan_code: 'plus',
              plan_title: 'Плюс',
              seats: 2,
              subscription: null,
              free: { remaining: 5000, quota: 10000 },
              ai_mode: 'paid',
              models: ['base'],
              features: [],
              can_buy: true,
              offers: [
                {
                  kind: 'plus',
                  title: 'Плюс',
                  price_kopecks: 150000,
                  tokens: 50000,
                  seats: 2,
                  days: 30,
                  available: true,
                },
              ],
            }
          : null,
      );
    if (p === '/billing/history') return reply([]);
    if (p === '/billing/teams/abc/payments' || p === '/billing/payments') return reply([payment]);
    if (p === '/billing/payments/a913/refund-requests') {
      const body = req.postDataJSON();
      assert.equal(body.reason, 'duplicate');
      assert(!('email' in body) && !('amount_kopecks' in body));
      submitted++;
      return reply(ticket);
    }
    if (p === '/billing/refund-requests/a712') return reply(ticket);
    if (p === '/admin/support')
      return reply({
        payments: true,
        view: true,
        refunds: true,
        telegram: true,
        new: 1,
        admins: [],
        user_id: 'tester',
      });
    if (p === '/admin/payments')
      return reply({
        ...empty,
        items: [payment],
        total: 1,
        totals: [
          { count: 1, currency: 'RUB', amount_kopecks: 150000, refunded_kopecks: 40000, net_kopecks: 110000 },
        ],
      });
    if (p === '/admin/payments/a913') return reply(payment);
    if (p === '/admin/support-audit')
      return reply({
        ...empty,
        total: 1,
        items: [{
          id: 'log', event: 'view.start', channel: 'web', created_at: date,
          actor_id: 'tester', actor_name: 'Андрей Тест', customer_id: 'abc', customer_name: payment.payer_name,
          object_id: 'session', result: 'ok', reason: 'Проверка тарифа',
          request_id: 'b5028144-c353-432b-804e-a03270506200',
        }],
      });
    if (p === '/admin/refund-requests' && new URL(req.url()).searchParams.get('status') === 'new')
      return reply({
        ...empty,
        items: [{ ...ticket, full_name: payment.payer_name, email: payment.payer_email, source: 'web' }],
        total: 1,
      });
    if (p === '/admin/users/abc/support-sessions')
      return reply({ id: 'abc', session: 'secret', expires_at: new Date(Date.now() + 900000).toISOString() });
    if (p === '/admin/support-sessions/abc/end') {
      assert.equal(req.headers()['x-support-session'], 'secret');
      return reply({ ok: true });
    }
    if (p.startsWith('/admin/support-view/')) {
      assert.equal(req.headers()['x-support-session'], 'secret');
      assert.equal(req.method(), 'GET');
      const params = new URL(req.url()).searchParams;
      if (p === '/admin/support-view/session') return reply({
        name: 'Анна', server_time: new Date().toISOString(), expires_at: new Date(Date.now() + 900000).toISOString(),
      });
      const screen = params.get('screen');
      const team = params.get('organization_id');
      if (['list', 'projects', 'detail', 'analytics', 'responses', 'response', 'answers'].includes(screen))
        assert(['a1', 'a2'].includes(team));
      if (screen === 'list') assert.equal(params.get('include_archived'), 'true');
      if (['responses', 'response', 'answers'].includes(screen)) assert.equal(params.get('survey_id'), 'c1');
      if (screen === 'response') assert.equal(params.get('response_id'), response.id);
      if (screen === 'answers') assert.equal(params.get('field_id'), 'q');
      if (team === 'a2' && ['detail', 'analytics'].includes(screen)) return route.fulfill({ status: 404 });
      const payload = {
        account: { id: 'abc', firstName: 'Анна', lastName: 'Иванова', role: 'user', email: '', createdAt: date },
        teams: [
          { ...org, id: 'a1', name: 'Команда Анны', owner_user_id: 'abc' },
          { ...org, id: 'a2', name: 'Другая команда', my_role: 'reader' },
        ],
        projects: [{ id: 'b1', name: survey.project_name, surveys_count: team === 'a1' ? 2 : 1, organization_id: team }],
        list: team === 'a2' ? [{ ...survey, organization_id: team, name: 'Тест другой команды' }] : [
          survey, { ...survey, id: 'c2', name: 'Архив Анны', status: 'archived' },
        ],
        detail: survey,
        analytics: { total: 1, used: 1, excluded: 0, metrics: [], responses_by_day: [], questions: [
          { field_id: 'q', type: 'longText', kind: 'text', label: 'Ваш отзыв', answered: 1, shown: 1, samples: [feedback] },
        ] },
        external: { items: [], next_offset: null },
        responses: { items: [response], total: 1, flagged: 0 },
        response: { ...response, total: 1, questions: [{ ...survey.pages[0].fields[0], options: [] }], quality_reasons: [] },
        answers: { field_id: 'q', total: 1, items: [{ response_id: response.id, number: 1, text: feedback, submitted_at: date }] },
        plans: { plans: [], payments_enabled: false },
      }[screen] ?? null;
      return reply({
        payload,
        name: 'Анна',
        teams: [org],
        team_id: 'abc',
        role: 'owner',
        plan: { title: 'Plus' },
        balance: {},
        projects: [],
        surveys: [],
        server_time: new Date().toISOString(),
        expires_at: new Date(Date.now() + 900000).toISOString(),
      });
    }
    if (p.includes('invitations')) return reply([]);
    if (p === '/notifications') return reply({ items: [], unread_count: 0 });
    return reply(empty);
  });
  await page.goto(origin + '/admin?tab=payments');
  const read = () => page.locator('body').innerText({ timeout: 2000 });
  await page
    .getByRole('button', { name: 'Платёж', exact: true })
    .click()
    .catch(async (e) => {
      console.error((await read()).slice(-900), errors);
      throw e;
    });
  await page.getByText('Карточка платежа').waitFor();
  await page.getByText('Проверить в ЮKassa').waitFor();
  await page.keyboard.press('Escape');
  await page.getByText('Карточка платежа').waitFor({ state: 'hidden' });
  const fit = () =>
    page.evaluate(
      () =>
        document.documentElement.scrollWidth <= 360 &&
        [...document.querySelectorAll('.support-list,.support-stack')].every(
          (n) => n.scrollWidth <= n.clientWidth + 2,
        ),
    );
  assert(await fit(), 'Mobile journal overflow');
  await page.goto(origin + '/admin?tab=refunds');
  await page.getByText('По этим условиям ничего нет').waitFor();
  assert(await fit(), 'Mobile queue overflow');
  await page.goto(origin + '/admin?tab=refunds&status=new');
  await page.getByText('№В-1042', { exact: true }).waitFor();
  for (const theme of ['dark', 'light']) {
    await page.emulateMedia({ colorScheme: theme });
    await page.waitForFunction((mode) => document.documentElement.dataset.theme === mode, theme);
    // The palette transition and the list reload may finish after data-theme changes.
    await page.waitForFunction(() => {
      const sample = document.createElement('span');
      sample.style.color = 'var(--app-text)';
      document.body.append(sample);
      const primary = getComputedStyle(sample).color;
      sample.remove();
      const selectors = ['.support-filters label', '.support-list strong', '.support-list article > div'];
      const rows = selectors.flatMap((s) => [...document.querySelectorAll(s)]);
      // The same colour can be serialized as rgba() and color(srgb ...) in different components.
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const rgba = (color) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        return ctx.getImageData(0, 0, 1, 1).data.join(',');
      };
      return rows.length >= 7 && rows.every((el) => rgba(getComputedStyle(el).color) === rgba(primary));
    });
  }
  assert(await fit(), 'Mobile refund row overflow');
  await page.goto(origin + '/admin?tab=audit');
  const entry = page.locator('.audit-entry summary');
  await entry.waitFor();
  assert((await entry.innerText()).includes('Андрей Тест'));
  assert(!(await read()).includes('b5028144'));
  await entry.focus();
  await page.keyboard.press('Enter');
  await page.getByText('Проверка тарифа', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Скопировать ID запроса' }).waitFor();
  assert(await fit(), 'Mobile audit overflow');
  console.log('Audit details passed');
  console.log('Admin journal, payment and queue passed');
  await page.goto(origin + '/settings?tab=plans');
  await page.getByRole('button', { name: 'История покупок' }).first().click();
  await page.getByRole('button', { name: 'Запросить возврат' }).waitFor();
  console.log('Team history in settings passed');
  for (const team of [true, false]) {
    teamMode = team;
    await page.goto(origin + '/profile?tab=subscription');
    if (team)
      await page
        .getByRole('button', { name: 'История покупок' })
        .first()
        .click()
        .catch(async (e) => {
          console.error((await read()).slice(-800), errors);
          throw e;
        });
    await page
      .getByRole('button', { name: 'Запросить возврат' })
      .click()
      .catch(async (e) => {
        console.error((await read()).slice(-800), errors);
        throw e;
      });
    await page.getByRole('combobox').last().focus();
    await page.keyboard.press('ArrowDown');
    await page.getByText('Двойное списание', { exact: true }).last().click();
    await page.getByRole('button', { name: 'Отправить запрос' }).click();
    await page.getByText(/Заявка №В-1042 принята/).waitFor();
    console.log(team ? 'Team purchase passed' : 'Personal purchase passed');
  }
  assert.equal(submitted, 2);
  for (const [id, needle] of Object.entries({
    payments: 'Начислено',
    'refund-queue': '№В-1042',
    audit: 'Начало просмотра аккаунта',
    empty: 'По этим условиям ничего нет',
    loading: '[data-slot="skeleton"], [role="status"][aria-label="Загрузка"]',
    failure: 'Не удалось обновить список',
    refund: 'Отправить запрос',
    reply: 'Уточните',
    session: 'Диагностический доступ',
  })) {
    await page.goto(origin + '/sb/iframe.html?viewMode=story&id=admin-support--' + id);
    await (id === 'loading' ? page.locator(needle).first() : page.getByText(needle, { exact: false }).first())
      .waitFor()
      .catch(async (e) => {
        console.error(id, (await read()).slice(-600), errors);
        throw e;
      });
    assert(await fit(), 'Story overflow ' + id);
    if (id === 'refund') {
      await page.getByLabel('ФИО').focus();
      await page.keyboard.press('Tab');
      assert(
        await page
          .locator('input[readonly]')
          .first()
          .evaluate((n) => n === document.activeElement),
      );
      await page.keyboard.press('Tab');
      assert(await page.getByRole('combobox').evaluate((n) => n === document.activeElement));
    }
    console.log(id, 'passed');
  }
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto(origin + '/admin');
  await page.getByText('anna@example.org').first().click();
  const opened = ctx.waitForEvent('page');
  await page.getByRole('button', { name: 'Диагностический доступ' }).click();
  const tab = await opened;
  await tab.setViewportSize({ width: 1366, height: 900 });
  tab.on('pageerror', (e) => errors.push(e.message));
  tab.setDefaultTimeout(9000);
  await tab.getByText(/Просмотр как Анна/).waitFor({ timeout: 9000 });
  await tab.getByRole('region', { name: 'Главная' }).waitFor();
  await tab.getByText('Архив Анны', { exact: true }).first().waitFor();
  await tab.getByText('Тест Анны', { exact: true }).first().click();
  const lastQuestion = tab.locator('.survey-form-outline__row').last();
  await lastQuestion.waitFor();
  for (const width of [1366, 360]) {
    await tab.setViewportSize({ width, height: 720 });
    await tab.waitForFunction(() => {
      const shell = document.querySelector('.support-workspace .app-shell-grid');
      return shell && shell.getBoundingClientRect().bottom <= innerHeight + 1;
    });
    await lastQuestion.evaluate((row) => {
      for (let el = row.parentElement; el; el = el.parentElement) {
        if (/auto|scroll/.test(getComputedStyle(el).overflowY)) el.scrollTop = el.scrollHeight;
      }
    });
    await tab.waitForFunction(() => {
      const rows = document.querySelectorAll('.survey-form-outline__row');
      const last = rows[rows.length - 1];
      const rect = last.getBoundingClientRect();
      return last.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.bottom - 2));
    });
  }
  await tab.setViewportSize({ width: 1366, height: 900 });
  console.log('Last question visible below the diagnostic toolbar on desktop and mobile');
  await tab.getByText('Аналитика', { exact: true }).first().click();
  await tab.waitForURL(/support-view#\/surveys\/c1\/results\/questions/);
  await tab.getByText(feedback, { exact: true }).first().waitFor();
  await tab.getByRole('button', { name: 'Ответ №1', exact: true }).first().click();
  const drawer = tab.getByRole('dialog').filter({ hasText: feedback });
  await drawer.waitFor();
  await tab.keyboard.press('Escape');
  await drawer.waitFor({ state: 'hidden' });
  await tab.getByRole('button', { name: 'Сводка', exact: true }).click();
  await tab.getByText('Скопировать диагностику').waitFor();
  await tab.getByRole('button', { name: 'Вернуться в аккаунт' }).click();
  await tab.getByText('Аналитика', { exact: true }).first().waitFor();
  await tab.getByText('Ответы (1)', { exact: true }).first().click();
  assert(await tab.getByRole('button', { name: 'Скачать CSV', exact: true }).isDisabled());
  await tab.getByRole('button', { name: 'Открыть ответ №1', exact: true }).click();
  await drawer.waitFor();
  await tab.keyboard.press('Escape');
  await drawer.waitFor({ state: 'hidden' });
  console.log('Archived recent survey, analytics, individual response and disabled CSV passed');
  await tab.getByRole('button', { name: 'Редактировать', exact: true }).first().click();
  await tab.getByRole('button', { name: 'Открыть редактор' }).click();
  const save = tab.getByRole('button', { name: 'Сохранить', exact: true });
  await save.waitFor();
  await tab.locator('textarea.form-editor__title-input').fill('Локальное изменение');
  assert(await save.isDisabled(), 'Diagnostic form must not save');
  await tab.getByRole('button', { name: 'Рабочее пространство' }).click();
  await tab.getByText('Другая команда', { exact: true }).click();
  await tab.getByText('Тест другой команды', { exact: true }).first().waitFor().catch(async (err) => {
    console.error(tab.url(), (await tab.locator('body').innerText()).slice(0, 1300), errors);
    throw err;
  });
  assert.equal(await tab.getByText('Тест Анны', { exact: true }).count(), 0);
  assert.equal(await tab.evaluate(() => localStorage.getItem('active_organization_id')), 'abc');
  assert(
    viewCalls.includes('/admin/support-view/workspace') &&
      viewCalls.every((v) => v.startsWith('/admin/support-view/') || v.endsWith('/support-sessions')),
    viewCalls.join(','),
  );
  assert.equal(await tab.evaluate(() => localStorage.getItem('access_token')), 'demo');
  await tab.reload();
  await tab.getByText(/Просмотр завершён/).waitFor({ timeout: 9000 });
  const next = ctx.waitForEvent('page');
  await page.getByRole('button', { name: 'Диагностический доступ' }).click();
  const mobile = await next;
  await mobile.setViewportSize({ width: 360, height: 850 });
  mobile.on('pageerror', (e) => errors.push(e.message));
  mobile.setDefaultTimeout(9000);
  await mobile.getByRole('region', { name: 'Главная' }).waitFor();
  assert(await mobile.evaluate(() => document.querySelector('.support-toolbar').scrollWidth <= 360));
  await mobile.getByRole('button', { name: 'Завершить просмотр' }).click();
  const closed = mobile.waitForEvent('close');
  await mobile.getByRole('button', { name: 'Завершить', exact: true }).click();
  await closed;
  assert(await page.getByRole('button', { name: 'Диагностический доступ' }).isVisible());
  assert.equal(await page.evaluate(() => localStorage.getItem('access_token')), 'demo');
  assert.deepEqual(errors, []);
  console.log('View isolation passed');
} finally {
  await browser.close();
  server.close();
}
