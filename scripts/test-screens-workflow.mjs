/** Isolated fixtures for the screen study journey. Called by test-research-workflow.mjs. */
export async function testScreens({ page, origin, org, project, screenshot, visible, assert }) {
  let study;
  let run;
  let cohort;
  let outdatedApi = true;
  let rejectNext = false;
  const stepAt = (index) => {
    const step = study.draft.steps[index];
    if (step?.type !== 'material') return step ?? null;
    return { ...step, fields: step.end.mode === 'manual' ? step.fields : undefined, url: asset };
  };
  const advance = () => {
    run.index++;
    run.step = stepAt(run.index);
    run.completed = !run.step;
    return run;
  };
  const events = [];
  let answers;
  const asset =
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="1600"><rect width="400" height="1600" fill="#efe9e1"/><rect x="22" y="52" width="356" height="400" rx="26" fill="#23403a"/><text x="50" y="135" font-size="32" fill="#fff">Попробуйте 14 дней</text><rect x="40" y="1170" width="320" height="60" rx="16" fill="#ebfb91"/><text x="115" y="1208" font-size="20">Начать бесплатно</text></svg>',
    );
  await page.route('**/*', async (route) => {
    const req = route.request();
    if (!['xhr', 'fetch'].includes(req.resourceType())) return route.fallback();
    const path = new URL(req.url()).pathname.replace(/^.*?(?=\/(?:public|screens)(?:\/|$))/, '');
    const reply = (data) => route.fulfill({ json: data });
    if (path === '/screens') {
      assert(req.method() === 'POST' && !!req.headers()['idempotency-key'], 'Create request with retry key');
      assert(req.postDataJSON().organization_id === org.id, 'Create in current team');
      if (outdatedApi) return route.fulfill({ status: 404, json: { detail: 'Not Found' } });
      study = {
        id: 'screen-id',
        token: 'screen-token',
        draft: req.postDataJSON().draft,
        revision: 1,
        organization: org.id,
        project: project.name,
        versions: [],
        status: 'draft',
        assets: {},
      };
      return reply({ id: study.id });
    }
    if (path === '/screens/screen-id') return reply(study);
    if (path.endsWith('/screen-id/assets'))
      return reply({ id: 'asset', url: asset, width: 400, height: 1600 });
    if (path.endsWith('/screen-id/draft')) {
      study.draft = req.postDataJSON().draft;
      return reply({ revision: ++study.revision });
    }
    if (path.endsWith('/screen-id/publish')) {
      study.status = 'open';
      study.versions = [{ number: 1, published_at: new Date().toISOString() }];
      study.assets = { asset: { url: asset, width: 400, height: 1600 } };
      return reply({ version: 1 });
    }
    if (path === '/public/screens/screen-token')
      return reply({
        name: study.draft.welcomeTitle ?? study.draft.name,
        welcome: study.draft.welcome,
        version: 1,
      });
    if (path.endsWith('/runs/r') && req.method() === 'GET') return reply(run);
    if (path === '/public/screens/screen-token/runs') {
      run = {
        id: 'r',
        index: 0,
        version: 1,
        total: study.draft.steps.length,
        seq: 0,
        step: stepAt(0),
        device: req.postDataJSON().device,
      };
      return reply(run);
    }
    if (path.endsWith('/runs/r/events')) {
      const body = req.postDataJSON();
      const e = body.events[0];
      if (body.answers && rejectNext) {
        rejectNext = false;
        return route.fulfill({ status: 422, json: { detail: 'invalid_answer' } });
      }
      assert(e.seq === run.seq + 1, 'Sequential events after validation error');
      if (e.type === 'shown') run.shown = true;
      events.push(e);
      run.seq = e.seq;
      if (e.type === 'end' || (e.type === 'tap' && run.step.end.mode === 'first_click')) {
        const current = study.draft.steps[run.index];
        run.shown = false;
        if (current.fields?.length && current.end.mode !== 'manual') {
          run.step = { type: 'questions', id: current.id, fields: current.fields };
        } else {
          if (current.fields?.length) answers = body.answers;
          advance();
        }
      }
      return reply(run);
    }
    if (path.endsWith('/runs/r/answers')) {
      answers = req.postDataJSON().answers;
      return reply(advance());
    }
    if (path.endsWith('/screen-id/results')) {
      if (cohort) return reply({ snapshot: study.draft, urls: { asset }, summary: null, runs: cohort });
      const taps = events.filter((e) => e.type === 'tap');
      return reply({
        snapshot: study.draft,
        urls: { asset },
        summary: null,
        runs: [
          {
            id: 'r',
            device: 'mobile',
            state: 'completed',
            started_at: new Date().toISOString(),
            answers: Object.entries(answers).map(([question_id, value]) => ({
              id: 'reply-' + question_id,
              question_id,
              value,
              grades: {},
            })),
            views: [
              {
                step_id: study.draft.steps[0].id,
                asset_id: 'asset',
                outcome: 'click',
                duration_ms: events.at(-1).elapsedMs,
                visible_marks: [25, 50, 75],
                max_depth: 0.87,
                taps,
              },
            ],
          },
        ],
      });
    }
    return route.fallback();
  });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const settings = page.getByRole('dialog', { name: 'Настройки материала' });
  const openSettings = async () => {
    await button('Настроить').click();
    await visible(settings);
  };
  const closeSettings = async () => {
    await button('Закрыть настройки материала').click();
    await settings.waitFor({ state: 'hidden' });
  };
  await page.goto(origin + '/surveys/new/screens');
  await visible(page.getByRole('heading', { name: 'Экраны', exact: true }));
  await screenshot('templates');
  await page.getByRole('button', { name: /Пять секунд/ }).click();
  await visible(page.getByRole('alert').filter({ hasText: 'На сервере нет модуля «Экраны»' }));
  outdatedApi = false;
  await page.getByRole('button', { name: /Пять секунд/ }).click();
  await button('Страница 2').click();
  await visible(page.getByLabel('Инструкция участнику').first());
  assert(study.draft.steps[0].end.timeoutMs === 5000, 'Five second draft after API update');
  assert((await page.locator('.sc-file').count()) === 0, 'Upload controls stay outside the compact card');
  await screenshot('material-card');
  await openSettings();
  await screenshot('material-settings');
  const uploads = await page
    .locator('.sc-file')
    .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect()));
  assert(uploads.length === 2 && uploads[0].bottom <= uploads[1].top, 'Uploads stacked vertically');
  const duration = page.getByRole('slider', { name: 'Сколько секунд показывать изображение?' });
  await duration.press('ArrowRight');
  const seconds = page.getByLabel('Время показа, с');
  assert((await seconds.inputValue()) === '6', 'Duration slider increments in seconds');
  await button('По таймеру').click();
  assert((await seconds.inputValue()) === '6', 'Clicking selected mode preserves duration');
  await seconds.fill('120');
  await duration.press('ArrowLeft');
  assert((await seconds.inputValue()) === '119', 'Long durations stay editable');
  await closeSettings();
  const settingTags = page.getByRole('group', { name: 'Настройки просмотра' });
  const durationTag = settingTags.getByText('119 с', { exact: true });
  await durationTag.hover();
  await visible(page.getByRole('tooltip').filter({ hasText: 'Столько времени участник видит изображение.' }));
  await page.keyboard.press('Escape');
  await durationTag.focus();
  await page.keyboard.press('Tab');
  await visible(page.getByRole('tooltip').filter({ hasText: 'Карта в результатах показывает, где участники нажимали на изображение.' }));
  await page.keyboard.press('Escape');
  await button('Страница 3').click();
  const desktop = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 844 });
  await button('Добавить страницу').click();
  await page.getByRole('menuitem', { name: 'Изображение' }).click();
  await visible(page.getByRole('heading', { name: 'Шаг 3 · Материал' }));
  await page.getByLabel('Инструкция участнику').last().fill('Вторая иллюстрация');
  const longTitle = 'Тест '.repeat(49).trim();
  await page.getByLabel('Название теста').fill(longTitle);
  await button('Сохранить').click();
  await visible(page.getByText('Черновик сохранён', { exact: true }));
  assert(study.draft.name === longTitle, 'Screen titles can exceed 200 characters');
  assert(study.draft.steps[2].instruction === 'Вторая иллюстрация', 'Added material saved separately');
  await page.setViewportSize(desktop);
  await button('Приветственная').click();
  await button('Добавить страницу').click();
  await page.getByRole('menuitem', { name: 'Блок вопросов' }).click();
  await visible(page.getByRole('heading', { name: 'Шаг 4 · Вопросы' }));
  await button('Один вариант').click();
  await visible(page.getByLabel('Вариант 2'));
  await button('Страница 3').click();
  await button('Короткий ответ').click();
  const second = page.getByRole('region', { name: 'Шаг 2', exact: true });
  assert((await second.getByLabel('Текст вопроса').count()) === 2, 'Adds to selected question block');
  const move = button('Переместить «Страница 3»');
  await move.focus();
  await page.keyboard.press('Space');
  await page.locator('.form-page-tabs [aria-pressed="true"]').waitFor();
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(
    () => {
      const handle = document.querySelector('.form-page-tabs [aria-pressed="true"]');
      const target = document.querySelector('[aria-label="Переместить «Страница 2»"]');
      return handle && target && handle.getBoundingClientRect().x < target.getBoundingClientRect().x;
    },
    null,
    { timeout: 3000 },
  );
  await page.keyboard.press('Space');
  await visible(page.getByRole('heading', { name: 'Шаг 1 · Вопросы' }));
  await button('Сохранить').click();
  await visible(page.getByText('Черновик сохранён', { exact: true }));
  assert(
    study.draft.steps[0].fields.length === 2 && study.draft.steps[1].end.timeoutMs === 119000,
    'Reordering preserves question and image settings',
  );
  await page.reload();
  await button('Страница 3').click();
  await openSettings();
  assert((await seconds.inputValue()) === '119', 'Saved duration restored after reload');
  await closeSettings();
  await button('Страница 2').click();
  await visible(page.getByRole('heading', { name: 'Шаг 1 · Вопросы' }));
  await page.goto(origin + '/surveys/new/screens');
  await page.getByRole('button', { name: /Первый клик/ }).click();
  await button('Страница 2').click();
  await visible(page.getByLabel('Инструкция участнику').first());
  await visible(page.getByText('Изображения не загружены', { exact: true }));
  await visible(page.getByText('Загрузите файлы в настройках материала.', { exact: true }));
  await openSettings();
  await visible(button('По клику'));
  await page.getByText('Ограничить время', { exact: true }).click();
  await duration.press('ArrowLeft');
  assert((await seconds.inputValue()) === '19', 'Click mode time limit also uses slider');
  await page.getByText('Ограничить время', { exact: true }).click();
  const uploadFields = page.locator('.sc-file');
  assert(await uploadFields.evaluateAll((fields) => fields.length > 0 && fields.every((field) => {
    const style = getComputedStyle(field);
    return style.backgroundColor === 'rgba(0, 0, 0, 0)' &&
      style.borderTopStyle === 'dashed' && !field.querySelector('svg');
  })), 'Empty upload fields show a border and text without an icon');
  await page
    .locator('input[type=file]')
    .last()
    .setInputFiles({ name: 'screen.png', mimeType: 'image/png', buffer: Buffer.from('fixture') });
  await visible(page.locator('.sc-file img'));
  await closeSettings();
  await visible(page.getByText('Нет изображения для устройства «Компьютер»', { exact: true }));
  await page.getByRole('group', { name: 'Изображения' }).getByRole('button', { name: 'Смартфон', exact: true }).click();
  const imagePreview = page.getByRole('dialog', { name: 'Изображение · Смартфон' });
  await visible(imagePreview.getByRole('img', { name: 'Изображение для устройства «Смартфон»' }));
  await page.keyboard.press('Escape');
  await imagePreview.waitFor({ state: 'hidden' });
  await page.getByRole('tab', { name: 'Публикация' }).click();
  await page.getByText('Масштабировать версию', { exact: false }).click();
  await page.getByRole('tab', { name: 'Шаги' }).click();
  await button('Страница 2').click();
  await page.getByLabel('Название теста').fill('Проверка оформления заказа');
  await visible(page.getByRole('heading', { name: 'Шаг 1 · Материал' }));
  await button('Приветственная').click();
  await screenshot('builder');
  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot('builder-mobile');
  const form = page.getByRole('form', { name: 'Сценарий теста' });
  assert(await form.evaluate((el) => el.scrollWidth <= el.clientWidth), 'Form fits mobile width');
  await page.setViewportSize(viewport);
  assert((await form.getByRole('checkbox').count()) === 0, 'Welcome contains no device controls');
  await page.getByPlaceholder('Заголовок (необязательно)').fill('Добро пожаловать в тест!');
  await button('Страница 2').click();
  await button('Предпросмотр').click();
  await visible(page.getByRole('dialog').getByText('Добро пожаловать в тест!'));
  await page.getByRole('dialog').getByRole('button', { name: 'Смартфон', exact: true }).click();
  await button('Начать').click();
  await visible(page.locator('.sc-image img'));
  assert(events.length === 0, 'Preview is local');
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await visible(page.getByRole('heading', { name: 'Шаг 1 · Материал' }));
  await page.getByRole('tab', { name: 'Публикация' }).click();
  await button('Опубликовать').click();
  await visible(page.getByLabel('Ссылка на исследование'));
  assert(
    study.draft.welcomeTitle === 'Добро пожаловать в тест!' && study.draft.scale,
    'Welcome and scaling saved',
  );
  assert(study.draft.name === 'Проверка оформления заказа', 'Updated title published');
  const link = await page.getByLabel('Ссылка на исследование').inputValue();
  await page.setViewportSize({ width: 400, height: 840 });
  await page.goto(link);
  await visible(page.getByRole('heading', { name: 'Добро пожаловать в тест!' }));
  await button('Начать').click();
  const img = page.locator('.sc-image img');
  await visible(img);
  await page.locator('.sc-image').evaluate((n) => (n.scrollTop = 720));
  await screenshot('material');
  const box = await img.boundingBox();
  await page.touchscreen.tap(box.x + box.width * 0.25, box.y + box.height * 0.75);
  await page.getByRole('textbox').first().fill('Здесь можно начать бесплатно');
  await button('Продолжить').click();
  await visible(page.getByText('Спасибо за участие!'));
  const clicks = events.filter((e) => e.type === 'tap');
  assert(run.device === 'mobile' && clicks[0]?.pointer === 'touch', 'Mobile tap');
  assert(
    clicks.length === 1 && Math.abs(clicks[0].x - 0.25) < 0.003 && Math.abs(clicks[0].y - 0.75) < 0.003,
    'One normalized click',
  );
  assert(
    events.filter((e) => e.type === 'shown').length === 1 &&
      events.some((e) => e.type === 'scroll' && e.marks.includes(75)),
    'One show and correct scroll',
  );
  await page.setViewportSize({ width: 1280, height: 960 });
  await page.goto(origin + '/surveys/screens/screen-id/results');
  await page.locator('.sc-point').click();
  await visible(page.locator('#screen-detail').getByText('Здесь можно начать бесплатно'));
  await screenshot('map');
  await button('Прокрутка').click();
  await visible(page.locator('.sc-depth').first());
  await page.getByLabel('Прохождения', { exact: true }).selectOption('other');
  await visible(page.getByText('Нет показов по выбранным условиям.'));
  cohort = Array.from({ length: 100 }, (_, i) => ({
    id: String(i),
    device: 'mobile',
    state: i < 80 && i !== 0 ? 'completed' : 'interrupted',
    started_at: new Date().toISOString(),
    answers: [],
    views: [
      {
        step_id: study.draft.steps[0].id,
        asset_id: 'asset',
        duration_ms: 5000,
        outcome: i < 60 ? 'click' : i < 75 ? 'not_found' : i < 80 ? 'timeout' : null,
        visible_marks: [25],
        max_depth: 0.3,
        taps: i < 60 ? [{ x: i / 100, y: 0.5, id: String(i), elapsedMs: 1000 + 20 * i }] : [],
      },
    ],
  }));
  await page.reload();
  const metric = (label) =>
    page
      .locator('.sc-metric')
      .filter({ has: page.getByText(label, { exact: true }) })
      .locator('strong');
  await visible(metric('Без клика'));
  assert((await metric('Без клика').innerText()) === '25%', '20 out of 80');
  assert((await metric('Прервано · 20').innerText()) === '20%', '20 out of 100');
  assert((await metric('До клика · медиана').innerText()) === '1.59 с', 'Median of clicks only');
  await page.getByLabel('Прохождения', { exact: true }).selectOption('other');
  assert((await page.locator('.sc-point').count()) === 1, 'A later interruption keeps a valid first click');
  cohort = undefined;
  for (const name of [
    'Пять секунд',
    'Понимание предложения',
    'Эмоциональное восприятие',
    'Реклама и лендинг',
    'Свободное изучение',
    'С нуля',
  ]) {
    await page.goto(origin + '/surveys/new/screens');
    await page.locator('.sc-templates button').filter({ hasText: name }).first().click();
    await button('Страница 2').click();
    await visible(page.getByLabel('Инструкция участнику').first());
    events.length = 0;
    await page.goto(link);
    await button('Начать').click();
    for (const step of study.draft.steps) {
      if (step.type === 'material') {
        await visible(img);
        if (step.end.mode === 'manual') await button('Завершить просмотр').click();
        else {
          await img.waitFor({ state: 'hidden', timeout: 8500 });
          await page.getByRole('textbox').first().waitFor();
          assert(events.at(-1).reason === 'timeout' && events.at(-1).elapsedMs === 5000, 'Five second timer');
        }
      } else {
        const radio = step.fields.find((f) => f.type === 'radio');
        if (radio) await page.getByText(radio.options[0].label, { exact: true }).first().click();
        await page.getByRole('textbox').first().fill('Бесплатный период');
        await button('Продолжить').click();
        await page.locator('.sc-image img, .sc-public h1').first().waitFor();
        if (radio) assert(answers[radio.id] === radio.options[0].id, 'Choice must send option id');
      }
    }
    await visible(page.getByText('Спасибо за участие!'));
    assert(
      events.filter((e) => e.type === 'shown').length ===
        study.draft.steps.filter((s) => s.type === 'material').length,
      'All materials shown',
    );
    console.log('Completed', name);
  }
  // Questions belong to the image page, even after saving and reopening it.
  await page.setViewportSize({ width: 1280, height: 960 });
  await page.goto(origin + '/surveys/new/screens');
  await page.getByRole('button', { name: /С нуля/ }).click();
  await button('Страница 2').click();
  await button('Короткий ответ').click();
  const inputs = page.getByLabel('Текст вопроса', { exact: true });
  await inputs.first().fill('Какой тариф выберете?');
  assert((await button('Добавить вопрос').count()) === 0, 'Questions are added from the toolbox');
  const firstQuestion = page.getByRole('region', { name: 'Вопрос', exact: true }).first();
  const dragTo = async (source, target, duringDrag) => {
    await source.scrollIntoViewIfNeeded();
    const from = await source.boundingBox();
    const to = await target.boundingBox();
    const canvas = await page.locator('.sc-canvas').boundingBox();
    const visibleTop = Math.max(to.y, canvas.y);
    const visibleBottom = Math.min(to.y + to.height, canvas.y + canvas.height);
    assert(visibleBottom > visibleTop, 'Drop target is visible in the canvas');
    const targetY = (visibleTop + visibleBottom) / 2;
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    if (duringDrag) await page.mouse.move(from.x + from.width / 2, targetY, { steps: 8 });
    await page.mouse.move(to.x + to.width / 2, targetY, { steps: 15 });
    if (duringDrag) await duringDrag();
    await page.mouse.up();
  };
  await dragTo(button('Развёрнутый ответ'), firstQuestion, async () => {
    await visible(page.locator('[data-screen-drop-slot]'));
  });
  assert(await inputs.first().inputValue() === 'Какой тариф выберете?', 'Panel drop inserts after the target card');
  await inputs.nth(1).fill('Объясните выбор');
  const materialCard = page.locator('.sc-survey-block').filter({
    has: page.getByRole('heading', { name: 'Шаг 1 · Материал' }),
  });
  await page.setViewportSize({ width: 1280, height: 1150 });
  await materialCard.scrollIntoViewIfNeeded();
  await dragTo(page.getByRole('button', { name: 'Переместить блок «Какой тариф выберете?»' }), materialCard);
  await page.waitForFunction(() => {
    const input = document.querySelector('[aria-label="Текст вопроса"]');
    const materialHeading = document.querySelector('.sc-survey-block h2');
    return input && materialHeading &&
      !!(input.compareDocumentPosition(materialHeading) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  await button('Сохранить').click();
  await visible(page.getByText('Черновик сохранён', { exact: true }));
  await page.reload();
  await button('Страница 2').click();
  assert(study.draft.steps[0].beforeFields[0].label === 'Какой тариф выберете?', 'Question order saved');
  await button('Предпросмотр').click();
  const preview = page.getByRole('dialog');
  await preview.getByRole('button', { name: 'Начать' }).click();
  await visible(preview.getByRole('textbox'));
  assert((await preview.locator('.sc-image').count()) === 0, 'Preceding questions appear before the image');
  await page.keyboard.press('Escape');
  await preview.waitFor({ state: 'hidden' });
  await page.locator('.sc-survey-block').filter({ has: page.getByRole('heading', { name: 'Шаг 1 · Материал' }) })
    .getByRole('button', { name: 'Переместить вверх' }).click();
  await page.getByText('Обязательный', { exact: true }).last().click();
  assert((await page.locator('.form-page-tabs__button').count()) === 2, 'No extra page for image questions');
  await button('Сохранить').click();
  await visible(page.getByText('Черновик сохранён', { exact: true }));
  await page.reload();
  await button('Страница 2').click();
  assert((await inputs.nth(1).inputValue()) === 'Объясните выбор', 'Questions restored with image');
  const current = study.draft.steps[0];
  const [firstField, secondField] = current.fields;
  for (const mode of ['manual', 'first_click', 'timer']) {
    current.end = { mode, allowNotFound: true, timeoutMs: mode === 'timer' ? 1000 : null };
    events.length = 0;
    answers = undefined;
    await page.goto(link);
    await button('Начать').click();
    await visible(img);
    const boxes = page.getByRole('textbox');
    if (mode === 'manual') {
      await visible(boxes.first());
      assert(
        await boxes
          .first()
          .evaluate(
            (n) =>
              n.getBoundingClientRect().top >=
              document.querySelector('.sc-image img').getBoundingClientRect().bottom,
          ),
        'Questions follow image',
      );
      await boxes.first().fill('Базовый');
      await button('Продолжить').click();
      await boxes.last().fill('Первый ответ');
      rejectNext = true;
      await button('Продолжить').click();
      await visible(page.getByRole('alert').filter({ hasText: 'Проверьте ответы' }));
      await page.reload();
      await visible(boxes.first());
      assert(
        (await boxes.first().inputValue()) === 'Базовый' &&
          (await boxes.last().inputValue()) === 'Первый ответ',
        'Rejected answers survive reload',
      );
    } else {
      assert((await boxes.count()) === 0, 'No question hints while viewing');
      if (mode === 'first_click') await img.click({ position: { x: 50, y: 50 } });
      await visible(boxes.first());
      assert(run.index === 0 && run.step.type === 'questions' && !run.completed, 'Questions on same step');
      await boxes.first().fill('Базовый');
    }
    await boxes.last().fill('Доступная цена');
    await button('Продолжить').click();
    await visible(page.getByText('Спасибо за участие!'));
    assert(answers[firstField.id] === 'Базовый' && answers[secondField.id] === 'Доступная цена', 'Both answers saved');
    assert(events.filter((e) => e.type === 'shown').length === 1, 'Single view for combined page');
    console.log('Combined page passed', mode);
  }
  study.versions = [{ number: 1, published_at: new Date().toISOString() }];
  study.status = 'open';
  current.assets = { mobile: 'asset' };
  await page.goto(origin + '/surveys/screens/screen-id/results');
  await visible(page.getByText('Какой тариф выберете? · 1', { exact: true }));
  await visible(page.getByText('Объясните выбор · 1', { exact: true }));
  console.log(
    'PASS: screen publication, local preview, first click, relative coordinates, questionnaire, response and map filters.',
  );
}
