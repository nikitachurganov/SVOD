// Run after npm run build:surveys with RESEARCH_TEST_STATES=1 npm run test:research:ui.
// All survey data, status changes and failure responses use the workflow's local fixtures.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function checkSurveyStates({
  page, origin, survey, question, results, org, project, errors, screenshot, setRole, setSurvey,
}) {
  const home = origin + '/surveys';
  const base = home + '/' + survey.id;
  const show = locator => locator.waitFor({ state: 'visible', timeout: 10000 });
  const button = name => page.getByRole('button', { name, exact: true });
  const tab = name => page.getByRole('tab', { name, exact: true });
  const text = value => page.getByText(value, { exact: true }).first();
  const panel = page.getByRole('tabpanel');
  const layoutIssues = [];
  const roles = ['reader', 'editor', 'admin', 'owner'];
  const widths = [320, 390, 768, 1024, 1440, 1920];
  const fit = async label => {
    const measure = () => page.evaluate(() => {
      const nodes = [document.documentElement, ...document.querySelectorAll('.app-survey-home__viewport, .survey-page, .survey-page__body')];
      return nodes.filter(n => n.clientWidth && n.scrollWidth > n.clientWidth + 1)
        .map(n => [n.className, n.clientWidth, n.scrollWidth, [...n.querySelectorAll('*')]
          .filter(el => el.getBoundingClientRect().right > n.getBoundingClientRect().right + 1)
          .slice(0, 3).map(el => [el.tagName, el.getAttribute('class'), el.clientWidth])]);
    });
    // Chart canvases resize asynchronously when a hidden tab becomes visible.
    let overflow = await measure();
    for (let attempt = 0; overflow.length && attempt < 12; attempt++) {
      await page.waitForTimeout(100);
      overflow = await measure();
    }
    if (overflow.length) {
      layoutIssues.push([label, overflow]);
      await screenshot('overflow-' + label);
    }
  };
  const clean = label => assert.deepEqual(errors, [], label);
  page.setDefaultTimeout(10000);
  const gates = Promise.withResolvers();
  const projects = /\/survey-projects(?:\?|$)/;
  const catalog = /\/surveys\?[^/]*organization_id=/;
  let mode = 'loading';
  const homeReply = async route => {
    const isProject = route.request().url().includes('survey-projects');
    if (mode === 'loading') await gates.promise;
    if (mode === 'empty') return route.fulfill({ json: [] });
    if (mode === 'both' || mode === (isProject ? 'projects' : 'surveys')) {
      return route.fulfill({ status: 500, json: { detail: 'fixture_failure' } });
    }
    await route.fallback();
  };
  await page.route(projects, homeReply);
  await page.route(catalog, homeReply);
  await page.goto(home);
  await show(page.getByRole('status', { name: 'Загрузка тестов' }));
  await show(page.getByRole('status', { name: 'Загрузка проектов' }));
  await screenshot('home-pending');
  mode = 'empty';
  gates.resolve();
  await show(text('Тестов пока нет или они не соответствуют фильтрам'));
  await show(page.getByText(/Проектов пока нет/));
  await screenshot('home-empty');
  for (const failed of ['surveys', 'projects', 'both']) {
    mode = failed;
    await page.reload();
    if (failed !== 'projects') await show(text('Не удалось загрузить тесты'));
    else await show(page.getByRole('link', { name: survey.name, exact: true }));
    if (failed !== 'surveys') await show(text('Не удалось загрузить проекты'));
    else await show(page.getByRole('link', { name: project.name, exact: true }).first());
    await screenshot('home-error-' + failed);
    mode = 'ok';
    await button('Повторить').first().click();
    await show(page.getByRole('link', { name: survey.name, exact: true }));
    await show(page.getByRole('link', { name: project.name, exact: true }).first());
    clean(failed);
  }
  console.log('PASS home: loading, empty, independent errors, both errors and recovery');
  for (const role of roles) {
    setRole(role);
    await page.goto(home);
    await show(page.getByRole('link', { name: survey.name, exact: true }));
    await show(page.getByRole('link', { name: project.name, exact: true }).first());
    assert.equal(await page.getByRole('group', { name: 'Быстрое создание теста' }).count(), role === 'reader' ? 0 : 1);
    clean('home ' + role);
  }
  const viewport = page.viewportSize();
  for (const theme of ['dark', 'light']) {
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await show(page.locator('html[data-theme="' + theme + '"]'));
    for (const width of widths) {
      await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
      await fit('home ' + theme + ' ' + width);
      if (width === 320) await screenshot('home-reduced-' + theme);
    }
  }
  await page.setViewportSize(viewport);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  console.log('PASS home: four team roles, two themes, six viewport sizes with reduced motion');
  const detail = /\/surveys\/study-one(?:\?|$)/;
  let failure = 0;
  let pending = Promise.withResolvers();
  await page.route(detail, async route => {
    if (route.request().resourceType() === 'document') return route.fallback();
    if (pending) await pending.promise;
    if (failure) return route.fulfill({ status: failure, json: { detail: 'fixture_error' } });
    return route.fallback();
  });
  await page.goto(base);
  await show(page.locator('main [role="status"][aria-busy="true"]').first());
  await screenshot('survey-pending');
  pending.resolve();
  pending = null;
  await show(text(question.label));
  for (const status of [403, 404, 500]) {
    failure = status;
    await page.reload();
    await show(button('Повторить'));
    if (status !== 500) await show(page.getByText(/Опрос недоступен/));
    assert.equal(await button('Редактировать').count(), 0);
    await screenshot('survey-error-' + status);
    failure = 0;
    await button('Повторить').click();
    await show(text(question.label));
  }
  setSurvey({ ...survey, organization_id: org.id + '-other' });
  await page.reload();
  await show(text('Тест находится в другом пространстве'));
  assert.equal(await button('Редактировать').count(), 0);
  await button('К проектам').click();
  await page.waitForURL('**/surveys/projects');
  clean('detail');
  console.log('PASS survey: loading, 403, 404, 500, recovery, different workspace');

  const emptyResults = /\/surveys\/study-one\/results(?:\?|$)/;
  await page.route(emptyResults, route => route.fulfill({ json: { ...results, total: 0, used: 0, questions: [], responses_by_day: [] } }));
  const empty = { ...survey, responses_count: 0 };
  setSurvey({ ...empty, questions_count: 0, pages: [] });
  await page.goto(base + '/publication');
  await show(button('Опубликовать опрос'));
  assert(await button('Опубликовать опрос').isDisabled());
  assert.equal(await button('Предпросмотр').count(), 0);
  assert(await button('Скачать ответы (CSV)').isDisabled());
  for (const [name, message] of [['Сводка', 'Пока нет ответов'], ['Ответы (0)', 'Пока нет ответов'], ['Аналитика', 'Здесь появится статистика по каждому вопросу']]) {
    await tab(name).click();
    await show(panel.getByText(message, { exact: true }));
    await screenshot('empty-' + name.split(' ')[0]);
  }
  setSurvey(empty);
  await page.goto(base + '/publication');
  await button('Опубликовать опрос').click();
  await show(text('Приём ответов открыт'));
  await button('Остановить приём ответов').click();
  await button('Остановить приём').click();
  await show(text('Приём ответов остановлен'));
  await screenshot('survey-closed');
  await button('Открыть приём снова').click();
  await show(text('Приём ответов открыт'));
  await page.reload();
  await show(text('Приём ответов открыт'));
  await page.unroute(emptyResults);
  clean('publication');
  console.log('PASS survey: empty form, no responses, publish, stop, reopen, reload');

  for (const [status, title] of [['draft', 'Опрос ещё не опубликован'], ['open', 'Приём ответов открыт'], ['closed', 'Приём ответов остановлен'], ['archived', 'Опрос в архиве']]) {
    setSurvey({ ...survey, status });
    for (const role of roles) {
      setRole(role);
      await page.goto(base + '/publication');
      await show(page.getByRole('heading', { name: title, exact: true }));
      if (role === 'reader') {
        for (const label of ['Редактировать', 'Спросить ИИ', 'Опубликовать опрос', 'Остановить приём ответов', 'Открыть приём снова', 'В архив']) {
          assert.equal(await button(label).count(), 0, role + ' ' + status + ' ' + label);
        }
      } else {
        assert.equal(await button('Редактировать').isDisabled(), status === 'archived');
        assert.equal(await button('В архив').count(), status === 'archived' ? 0 : 1);
      }
      assert.equal(await page.getByLabel('Ссылка для респондентов').count(), ['closed', 'open'].includes(status) ? 1 : 0);
      await screenshot(role + '-' + status);
      clean(role + ' ' + status);
    }
  }
  console.log('PASS survey: four team roles across all four statuses');
  setSurvey({ ...survey, status: 'open', name: 'Исследование ' + 'Название'.repeat(22) });
  await page.goto(base);
  await show(text(question.label));
  for (const theme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: theme });
    await show(page.locator('html[data-theme="' + theme + '"]'));
    for (const width of widths) {
      await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
      for (const name of ['Вопросы', 'Сводка', 'Аналитика', 'Ответы (2)', 'Настройки']) {
        await tab(name).click();
        await show(page.getByRole('tab', { name, selected: true }));
        await show(panel);
        await panel.locator('[aria-busy="true"][role="status"]').first().waitFor({ state: 'hidden' });
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        await fit([theme, width, name].join(' '));
        if (width === 390 || width === 1440) await screenshot([theme, width, name.split(' ')[0]].join('-'));
      }
    }
  }
  clean('layouts');
  assert.deepEqual(layoutIssues, []);
  console.log('PASS layout: long title, five tabs, two themes, six viewport sizes');
}

// The respondent has no author account. Preview and actual submission must stay separate.
export async function checkResponses({ page, origin, survey, errors, screenshot, setSurvey }) {
  page.setDefaultTimeout(10000);
  const base = origin + '/surveys/' + survey.id;
  const url = origin + '/survey/' + survey.public_token;
  const button = name => page.getByRole('button', { name, exact: true });
  const show = locator => locator.waitFor({ state: 'visible' });
  const dialog = page.getByRole('dialog');
  const submit = button('Отправить ответы');
  const consent = page.getByRole('checkbox', { name: /согласен на сохранение/ });
  const consentError = page.getByText('Подтвердите согласие, чтобы отправить ответы.', { exact: true });
  const submissions = [];
  let publicPages = survey.pages;
  let status = 200;
  await page.route(/\/public\/surveys\/fixture-token(?:\/responses)?(?:\?|$)/, async route => {
    if (route.request().method() === 'POST') {
      submissions.push(route.request().postDataJSON());
      if (submissions.length === 1) return route.fulfill({ status: 500, json: {} });
      return route.fulfill({ status: 201, json: {} });
    }
    await route.fulfill({ status, json: status === 200 ? { ...survey, pages: publicPages } : {} });
  });
  const region = {
    id: 'region', type: 'dropdown', label: 'В каком округе находится компания?', required: true,
    options: [{ id: 'central', label: 'Центральный' }, { id: 'south', label: 'Южный' }],
  };
  const delivery = {
    id: 'delivery', type: 'checkbox', label: 'Как вы получаете заказ?', required: true,
    options: [{ id: 'courier', label: 'Курьером' }, { id: 'other', label: 'Другое', isOther: true }],
  };
  const clickEdge = async (label, checked) => {
    const option = dialog.getByRole('button', { name: label, exact: true });
    const card = dialog.locator('.app-choice-field__card').filter({ has: page.getByText(label, { exact: true }) });
    const { width } = await card.boundingBox();
    await card.click({ position: { x: width - 12, y: 3 } });
    assert.equal(await option.getAttribute('aria-pressed'), String(checked));
  };
  setSurvey({ ...survey, responses_count: 0, pages: [
    { ...survey.pages[0], fields: [region, ...survey.pages[0].fields] },
    { id: 'delivery-page', title: 'Получение', fields: [delivery] },
  ] });
  await page.goto(base + '/edit');
  await button('Предпросмотр').click();
  await show(dialog.getByRole('heading', { name: survey.name, level: 1 }));
  await clickEdge('Да', true);
  await button('Далее').click();
  await show(dialog.getByText('Выберите вариант ответа', { exact: true }));
  await dialog.getByRole('combobox').click();
  await page.getByRole('option', { name: 'Центральный' }).click();
  await button('Далее').click();
  await show(consent);
  await clickEdge('Курьером', true);
  await clickEdge('Курьером', false);
  await clickEdge('Другое', true);
  const other = dialog.getByPlaceholder('Укажите свой вариант');
  await other.click();
  await other.fill('Самовывоз');
  await submit.click();
  await button('Пройти заново').click();
  await show(dialog.getByRole('combobox'));
  assert.equal(await dialog.locator('.app-choice-field__card--selected').count(), 0);
  assert.equal(submissions.length, 0);
  await button('Закрыть предпросмотр').click();
  console.log('PASS draft preview: dropdown validation, full option rows, custom answer and restart without submission');

  setSurvey({ ...survey, status: 'open' });
  await page.goto(base);
  await button('Предпросмотр').click();
  await show(dialog);
  await show(consent);
  assert.equal(await consent.isChecked(), false);
  await show(dialog.getByRole('button', { name: 'О платформе' }));
  await submit.click();
  await show(dialog.getByText('Спасибо за участие!'));
  await show(dialog.getByText(/В предпросмотре ответы не сохраняются/));
  assert.equal(submissions.length, 0);
  await button('Закрыть предпросмотр').click();
  await dialog.waitFor({ state: 'hidden' });
  await button('Поделиться').click();
  await show(dialog);
  assert((await dialog.getByLabel('Ссылка на опрос').inputValue()).endsWith('/survey/' + survey.public_token));
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  await button('Редактировать').click();
  await show(button('Открыть редактор'));
  await dialog.getByRole('button', { name: 'Отмена' }).click();
  await dialog.waitFor({ state: 'hidden' });
  console.log('PASS preview, share link, warning before editing a survey with answers');

  const items = ['yes', 'no'].map((value, i) => ({
    id: 'answer-' + i, number: i + 1, submitted_at: survey.created_at,
    quality_status: 'ok', quality_flags: null, duration_seconds: 31,
    answers: { 'q-one': value }, preview: [{ kind: 'value', label: 'Доставка', text: i ? 'Нет' : 'Да' }],
  }));
  let failList = false;
  const csv = '\uFEFFНомер;Ответ\r\n1;Да\r\n2;Нет\r\n';
  await page.route(/\/surveys\/study-one\/responses(?:\/[^?]+)?(?:\?|$)/, async route => {
    if (route.request().resourceType() === 'document') return route.fallback();
    const id = new URL(route.request().url()).pathname.split('/').pop();
    if (id === 'export.csv') return route.fulfill({ contentType: 'text/csv', body: csv });
    if (id === 'responses') return route.fulfill({ status: failList ? 500 : 200, json: { total: 2, flagged: 0, items } });
    const row = items.find(item => item.id === id);
    if (!row) return route.fulfill({ status: 404, json: {} });
    return route.fulfill({ json: {
      ...row, total: 2, quality_reasons: [], questions: survey.pages[0].fields,
      prev_id: row.number === 2 ? 'answer-0' : null, next_id: row.number === 1 ? 'answer-1' : null,
    } });
  });
  await page.goto(base + '/results/responses');
  await button('Открыть ответ №1').click();
  await show(page.getByText('Ответ №1', { exact: true }));
  assert(await button('Предыдущий ответ').isDisabled());
  await button('Следующий ответ').click();
  await show(page.getByText('Ответ №2', { exact: true }));
  assert(await button('Следующий ответ').isDisabled());
  await button('Предыдущий ответ').click();
  await show(page.getByText('Ответ №1', { exact: true }));
  await screenshot('answer-detail');
  await page.goto(base + '/results/responses/missing');
  await show(page.getByText('Ответ не найден', { exact: true }));
  failList = true;
  await page.goto(base + '/results/responses');
  await show(page.getByText(/Не удалось загрузить ответы/));
  failList = false;
  setSurvey({ ...survey, status: 'archived', project_name: 'Добро пожаловать' });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const responsesPath = width === 390 ? '/responses' : '/results/responses';
    for (const [path, name] of [[responsesPath, 'Скачать CSV'], ['/publication', 'Скачать ответы (CSV)']]) {
      await page.goto(base + path);
      const [download] = await Promise.all([page.waitForEvent('download'), button(name).click()]);
      assert.equal(download.suggestedFilename(), survey.name + '.csv');
      assert.equal(await readFile(await download.path(), 'utf8'), csv);
    }
  }
  console.log('PASS responses: details, navigation, list failure, archived CSV from both tabs at 1440 and 390');

  await page.addInitScript(() => { localStorage.removeItem('access_token'); });
  await page.setViewportSize({ width: 390, height: 844 });
  for (status of [404, 410, 429, 500]) {
    await page.goto(url);
    await show(page.getByText(status === 410 ? 'Опрос завершён' : 'Опрос недоступен', { exact: true }));
    assert.equal(await submit.count(), 0);
  }
  status = 200;
  const renderer = /\/FormilyFormRenderer-[^/]+\.js(?:\?|$)/;
  const loading = Promise.withResolvers();
  const resume = Promise.withResolvers();
  await page.route(renderer, async route => {
    loading.resolve();
    await resume.promise;
    await route.fallback();
  });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  const choice = page.getByRole('radiogroup').getByRole('button', { name: 'Да', exact: true });
  const lazy = await Promise.race([loading.promise.then(() => true), show(choice).then(() => false)]);
  if (lazy) {
    const active = await submit.isVisible() && await submit.isEnabled();
    if (active) await submit.click();
    resume.resolve();
    assert(!active, 'Submit was enabled before the form loaded');
  }
  await show(choice);
  await submit.click();
  await show(page.getByText('Выберите вариант ответа', { exact: true }));
  await screenshot('public-required');
  assert.equal(submissions.length, 0);
  await choice.click();
  assert.equal(await consent.isChecked(), false);
  await submit.press('Enter');
  await show(consentError);
  assert.equal(submissions.length, 0);
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-invalid') === 'true');
  await page.keyboard.press('Space');
  assert.equal(await consent.isChecked(), true);
  await consentError.waitFor({ state: 'hidden' });
  await submit.click();
  await show(page.getByText(/Не удалось выполнить запрос/));
  assert.equal(await page.locator('.app-choice-field__card--selected').innerText(), 'Да');
  await screenshot('public-retry');
  await submit.click();
  await show(page.getByText('Спасибо за участие!', { exact: true }));
  assert.equal(submissions.length, 2);
  assert.deepEqual(submissions[0].answers, submissions[1].answers);
  assert.deepEqual(Object.keys(submissions[1].answers), ['q-one']);
  assert.deepEqual(Object.keys(submissions[1]).sort(), ['answers', 'duration_seconds']);
  await screenshot('public-success');
  console.log('PASS respondent: unavailable, closed, rate limit, server error, required question, retry and success');

  publicPages = [...survey.pages, {
    id: 'preferences', title: 'Получение', fields: [{
      id: 'delivery', type: 'checkbox', label: 'Как вы получаете заказ?', required: true,
      options: [{ id: 'courier', label: 'Курьером' }, { id: 'pickup', label: 'Самовывоз' }],
    }],
  }];
  await page.goto(url);
  const next = button('Далее');
  await next.click();
  await show(page.getByText('Выберите вариант ответа', { exact: true }));
  assert.equal(await consent.count(), 0);
  await choice.click();
  await next.click();
  assert.equal(await consent.isChecked(), false);
  await submit.click();
  await show(page.getByText('Выберите хотя бы один вариант', { exact: true }));
  assert.equal(submissions.length, 2);
  await button('Курьером').click();
  await button('Самовывоз').click();
  await page.getByText(/Я согласен на сохранение/).click();
  assert.equal(await consent.isChecked(), true);
  await button('Назад').click();
  assert.equal(await consent.count(), 0);
  await show(choice);
  const selected = page.locator('.app-choice-field__card--selected');
  assert.equal(await selected.innerText(), 'Да');
  await next.click();
  await show(button('Курьером'));
  assert.equal(await consent.isChecked(), true);
  assert.deepEqual(await selected.allInnerTexts(), ['Курьером', 'Самовывоз']);
  await submit.click();
  await show(page.getByText('Спасибо за участие!', { exact: true }));
  assert.equal(submissions.length, 3);
  assert.deepEqual(submissions[2].answers['q-one'], submissions[1].answers['q-one']);
  assert.equal(submissions[2].answers.delivery.length, 2);
  assert.deepEqual(errors, []);
  console.log('PASS respondent: required radio and checkbox, back, next, saved selections and final payload');
}
