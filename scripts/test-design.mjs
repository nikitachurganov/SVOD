import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { figmaTheme } from '../src/shared/context/figma-theme.ts'
import { figmaVariants } from '../storybook/figmaVariants.ts'

const require = createRequire(import.meta.url)

async function checkReports(page, open) {
  const click = name => page.getByRole('button', { name, exact: true }).click()
  await open('reports-results--overview', '.sv-table')
  const viewport = page.viewportSize()
  await page.setViewportSize({ width: 390, height: 844 })
  const tableWidth = await page.locator('.sv-table').evaluate(table => table.offsetWidth)
  assert.equal(tableWidth, 480, 'Preserve scroll.x on narrow screens')
  await page.setViewportSize(viewport)
  const rows = page.locator('.sv-table-tbody tr')
  assert.equal(await page.locator('.sv-table-thead tr').count(), 2)
  assert.equal(await page.locator('.survey-donut circle').count(), 2)
  assert.equal(await page.locator('.sv-column-bar').count(), 2)
  await click('Ответы')
  await click('Ответы')
  assert.match(await rows.first().innerText(), /Самовывоз/)
  await click('Следующая страница')
  assert.match(await rows.first().innerText(), /Курьер/)
  await page.getByRole('combobox', { name: 'На странице' }).click()
  await page.getByRole('option', { name: '3 на странице' }).click()
  assert.equal(await rows.count(), 3)
  assert.equal(await page.locator('[aria-current=page]').innerText(), '1')
  await click('Загрузка')
  assert(await page.locator('.sv-table').evaluate(table => table.inert))
  await click('Загрузка')
  const disclosure = page.getByRole('button', { name: 'Как считали' })
  await disclosure.focus()
  await disclosure.press('Enter')
  assert.equal(await disclosure.getAttribute('aria-expanded'), 'true')
  await page.getByText('Неделя', { exact: true }).waitFor()
  await disclosure.press('Space')
  assert.equal(await disclosure.getAttribute('aria-expanded'), 'false')
  assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'), '80')
  await open('reports-results--sharing', 'button')
  await click('Поделиться')
  const canvas = page.locator('canvas.share-survey__qr-code')
  await canvas.waitFor()
  assert(await canvas.evaluate(el => {
    const pixels = el.getContext('2d').getImageData(0, 0, el.width, el.height).data
    return pixels.some((channel, i) => i % 4 === 0 && channel === 0 && pixels[i + 3] === 255)
  }))
  const download = page.waitForEvent('download')
  await click('Скачать PNG')
  assert.equal((await download).suggestedFilename(), 'qr-opros.png')
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await page.waitForFunction(() => document.activeElement?.textContent === 'Поделиться')
  await open('reports-results--guide', 'button')
  await click('Начать обучение')
  await page.locator('.sv-tour').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.sv-tour').waitFor({ state: 'detached' })
  await open('overlays-drawer--default', 'button')
  await click('Открыть справку')
  await page.getByRole('dialog').waitFor()
  await click('Закрыть')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
}

async function checkFormControls(page, open) {
  const click = name => page.getByRole('button', { name, exact: true }).click()
  await open('form-controls--contact', '.sv-form')
  await click('Проверить')
  await page.getByText('Укажите контакт').waitFor()
  await page.getByLabel('Контакт', { exact: false }).fill('Иван')
  await page.getByText('Телефон', { exact: true }).click()
  await click('Проверить')
  const result = page.locator('#storybook-root output')
  await result.filter({ hasText: 'Иван' }).waitFor()
  assert.deepEqual(JSON.parse(await result.innerText()), { contact: 'Иван', channel: 'phone' })

  await open('form-controls--attachments', '.sv-upload')
  await page.locator('input[type=file]').setInputFiles(['one', 'two'].map(name => ({
    name, mimeType: 'text/plain', buffer: Buffer.from(name),
  })))
  await click('Удалить one')
  assert.deepEqual(await page.locator('.sv-file span').allTextContents(), ['two'])

  await open('form-controls--survey', '.sv-form')
  await click('Проверить')
  await page.locator('.sv-form-error').first().waitFor()
  await page.getByLabel('Имя', { exact: true }).fill('Анна')
  await page.getByRole('combobox').click()
  await page.getByRole('option', { name: 'Телефон' }).click()
  const date = page.locator('.sv-picker input').first()
  await date.click()
  await date.fill('24092024')
  await page.locator('.sv-days [aria-label="24.09.2024"]').waitFor()
  await date.press('ArrowDown')
  await page.locator('.sv-days [aria-label="24.09.2024"]:focus').waitFor()
  await page.keyboard.press('ArrowRight')
  await page.locator('.sv-days [aria-label="25.09.2024"]:focus').waitFor()
  await page.keyboard.press('Enter')
  await click('Выбрать время')
  await page.getByRole('group', { name: 'Часы' }).getByText('13', { exact: true }).click()
  await page.getByRole('group', { name: 'Минуты' }).getByText('47', { exact: true }).click()
  await click('Готово')
  await click('Проверить')
  await result.filter({ hasText: 'Анна' }).waitFor()
  assert.deepEqual(JSON.parse(await result.innerText()), {
    name: 'Анна', channel: 'phone', date: '2024-09-25', time: '13:47',
  })
  await date.fill('31022024')
  await date.press('Tab')
  await page.getByText('Проверьте дату').waitFor()

  await open('form-daterangepicker--default', '.sv-period')
  await click('Начало периода')
  const dates = page.locator('.sv-days button[data-outside=false]')
  await dates.nth(19).click()
  await dates.nth(4).click()
  assert.match(await page.locator('.sv-period').innerText(), /05[.].*20[.]/s)

  await open('form-radiobutton--default', '.sv-choice')
  await page.getByText('С именем', { exact: true }).click()
  assert(await page.getByRole('radio', { name: 'С именем' }).isChecked())
  await page.waitForFunction(() => new FormData(document.querySelector('#storybook-root form')).get('mode') === 'named')
  await page.getByRole('radio', { name: 'С именем' }).focus()
  // Radix moves focus asynchronously while the arrow key is held.
  await page.keyboard.down('ArrowLeft')
  await page.getByRole('radio', { name: 'Анонимно', checked: true }).waitFor()
  await page.keyboard.up('ArrowLeft')
  await open('form-radiobutton--nps', '.app-rating-button')
  for (const name of ['0', '8']) {
    const score = page.getByRole('radio', { name, exact: true })
    await score.click()
    assert(await score.isChecked())
  }
  await page.getByRole('button', { name: 'Сбросить' }).click()
  assert.equal(await page.getByRole('radio', { checked: true }).count(), 0)
  await open('form-switch--default', '.sv-switch')
  const toggle = page.getByRole('switch')
  await toggle.click()
  assert.equal(await toggle.getAttribute('aria-checked'), 'true')
}

async function checkFieldSizes(page, open) {
  for (const [size, height, padding] of [['small', 36, 12], ['middle', 44, 12], ['large', 64, 16]]) {
    const searchSize = { small: 'sm', middle: 'md', large: 'lg' }[size]
    await open('form-researchsearchfield--default&args=size:' + searchSize, '[role=search] input')
    const search = await page.locator('#storybook-root [role=search]').evaluate(root => {
      const field = root.querySelector('input')
      const icon = root.querySelector('svg').getBoundingClientRect()
      const box = field.getBoundingClientRect()
      const style = getComputedStyle(field)
      // Chromium can include the padding in clientLeft/clientTop on text inputs.
      return [box.height, parseFloat(style.fontSize), box.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft) - icon.right]
    })
    assert.deepEqual(search, [height, size === 'small' ? 14 : 16, size === 'small' ? 4 : 8])
    for (const name of ['textarea', 'datepicker', 'timepicker', 'daterangepicker']) {
      const range = name === 'daterangepicker'
      const selector = range ? '.sv-period' : '.sv-labeled-field .sv-field'
      await open('form-' + name + '--default&args=size:' + size, selector)
      const field = page.locator('#storybook-root ' + selector)
      const metrics = await field.evaluate(el => {
        const css = getComputedStyle(el)
        const box = el.getBoundingClientRect()
        const centered = [...el.querySelectorAll('svg')].every(icon => {
          const rect = icon.getBoundingClientRect()
          return Math.abs(rect.top + rect.height / 2 - box.top - box.height / 2) < 1
        })
        return [box.width, box.height, parseFloat(css.paddingLeft), centered]
      })
      assert.deepEqual(metrics, [range ? 360 : 280, height, padding, true], name + ' ' + size)
      if (range) continue
      const input = name === 'textarea' ? field : field.locator('input')
      await input.focus()
      await input.fill(name === 'textarea' ? 'Комментарий' : name === 'datepicker' ? '25092026' : '1347')
      await input.blur()
      if (size === 'large') {
        assert(await input.evaluate(async el => {
          const label = el.labels[0]
          await Promise.all(label.getAnimations().map(anim => anim.finished))
          const style = getComputedStyle(el)
          return el.getBoundingClientRect().top + parseFloat(style.borderTopWidth) + parseFloat(style.paddingTop)
            >= label.getBoundingClientRect().bottom
        }), name + ' label overlaps the value')
      }
    }
  }
}

async function checkFocusIndicators(page, theme, open) {
  const row = page.locator('#storybook-root [data-row="middle"]')
  const style = target => target.evaluate(async el => {
    await Promise.allSettled(el.getAnimations().filter(a => a.transitionProperty).map(a => a.finished))
    const css = getComputedStyle(el)
    return [css.borderColor, css.boxShadow, css.outlineStyle]
  })
  for (const selector of ['input[aria-label="Имя"]', '.app-phone-input', 'textarea.sv-field', 'input[aria-label="Название"]', '.sv-box:has(input[type=number])']) {
    const field = row.locator(selector)
    const input = selector === '.app-phone-input' || selector.startsWith('.sv-box') ? field.locator('input') : field
    const rest = await style(field)
    await input.click()
    await page.mouse.move(0, 0)
    assert(await input.evaluate(el => el === document.activeElement))
    assert.deepEqual(await style(field), rest, theme + ' pointer ' + selector)
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    assert(await input.evaluate(el => el === document.activeElement), selector)
    assert.notDeepEqual(await style(field), rest, theme + ' keyboard ' + selector)
    // Clicking an already focused input does not fire another focus event.
    await input.click()
    await page.mouse.move(0, 0)
    assert.deepEqual(await style(field), rest, theme + ' pointer after Tab ' + selector)
  }
  for (const selector of ['[data-slot="select-trigger"]', '.sv-combo']) {
    const trigger = row.locator(selector)
    const rest = await style(trigger)
    await trigger.click()
    await page.mouse.move(0, 0)
    assert.deepEqual(await style(trigger), rest, theme + ' open by pointer ' + selector)
    await page.keyboard.press('Escape')
    await page.waitForFunction(sel => {
      const el = document.querySelector('#storybook-root [data-row="middle"] ' + sel)
      return el.contains(document.activeElement) && !el.matches('[data-state="open"], [data-open=true]')
    }, selector, { timeout: 5000 })
    assert.notDeepEqual(await style(trigger), rest, theme + ' keyboard return ' + selector)
  }
  await open('form-input--default&args=size:large', '.sv-labeled-field[data-size=large] input')
  const largeInput = page.getByRole('textbox', { name: 'Электронная почта' })
  assert.equal(await largeInput.evaluate(el => getComputedStyle(el, '::placeholder').color), 'rgba(0, 0, 0, 0)')
  await largeInput.hover()
  await largeInput.click()
  const checkLabelGap = async () => {
    const metrics = await largeInput.evaluate(async input => {
      const label = input.labels[0]
      await Promise.all(label.getAnimations().map(animation => animation.finished))
      const style = getComputedStyle(input)
      const valueTop = input.getBoundingClientRect().top + parseFloat(style.borderTopWidth) + parseFloat(style.paddingTop)
      return { height: input.offsetHeight, gap: valueTop - label.getBoundingClientRect().bottom }
    })
    assert.equal(metrics.height, 64)
    assert(metrics.gap >= 0, 'Large input label overlaps its value')
  }
  await checkLabelGap()
  await largeInput.fill('anna@example.com')
  await largeInput.blur()
  await checkLabelGap()
  await open('form-select--default&args=size:large', '.sv-labeled-field[data-size=large] [data-slot=select-trigger]')
  const trigger = page.locator('#storybook-root [data-slot=select-trigger]')
  const checkArrow = async () => {
    const offset = await trigger.evaluate(button => {
      const field = button.getBoundingClientRect()
      const icon = button.querySelector('svg:last-child').getBoundingClientRect()
      return (icon.top + icon.bottom - field.top - field.bottom) / 2
    })
    assert(Math.abs(offset) < 1, 'Select arrow must be vertically centered')
  }
  await checkArrow()
  await trigger.click()
  await checkArrow()
  await page.getByRole('option', { name: 'Опрос' }).click()
  await checkArrow()
  for (const [size, height] of [['small', 36], ['middle', 44], ['large', 64]]) {
    await open('form-phoneinput--default&args=size:' + size, '.sv-labeled-field[data-size=' + size + '] input')
    const phone = page.getByRole('textbox', { name: 'Телефон' })
    const mask = page.locator('.app-phone-input__mirror')
    const box = await page.locator('.app-phone-input').boundingBox()
    assert.deepEqual([box.width, box.height], [280, height])
    assert.equal(await mask.isVisible(), size !== 'large')
    await phone.focus()
    assert(await mask.isVisible())
    await phone.pressSequentially('9001234567')
    await phone.blur()
    assert.equal(await phone.inputValue(), '+7 (900) 123-45-67')
    assert(await mask.isVisible())
  }
  await open('form-input--invalid', 'input[aria-invalid="true"]')
  const invalid = page.locator('#storybook-root input[aria-invalid="true"]')
  const errorStyle = await style(invalid)
  await invalid.click()
  await page.keyboard.type('x')
  assert.deepEqual(await style(invalid), errorStyle, theme + ' validation after click')
  await open('form-messageinput--default', '.message-input textarea')
  const message = page.locator('#storybook-root .message-input')
  const normal = await style(message)
  await message.locator('textarea').click()
  await page.keyboard.type('Example')
  assert.deepEqual(await style(message), normal, theme + ' typing after click')
  assert.equal(await message.getAttribute('data-expanded'), 'true')
}

async function checkDisabledIconButtons(page, theme) {
  const expected = figmaVariants['1:5088'].rows
    .filter(([, , , state]) => state === 'Disabled')
    .map(([, type, size]) => type.toLowerCase() + '/' + size).sort()
  const { actual, issues } = await page.evaluate(async () => {
    const buttons = [...document.querySelectorAll('#storybook-root button[data-icon-button-type]')]
    const probe = document.createElement('span')
    probe.style.color = 'var(--app-text-secondary)'
    probe.style.backgroundColor = 'var(--surface-disabled)'
    document.body.append(probe)
    const { color, backgroundColor } = getComputedStyle(probe)
    probe.remove()
    const sizes = {
      'icon-compact': ['Compact', 28, 16, 8],
      'icon-xs': ['XS', 24, 12, 8], 'icon-sm': ['S', 36, 16, 8],
      icon: ['M', 44, 16, 12], 'icon-lg': ['L', 64, 20, 12],
    }
    const actual = [], issues = []
    await Promise.all(buttons.flatMap(b => b.getAnimations().map(a => a.finished)))
    for (const button of buttons) {
      const { iconButtonType: type, size } = button.dataset
      const [label, side, iconSide, radius] = sizes[size]
      const key = type + '/' + label
      actual.push(key)
      const box = getComputedStyle(button)
      const icon = getComputedStyle(button.querySelector('svg'))
      const expectedBackground = type === 'ghost' ? 'rgba(0, 0, 0, 0)' : backgroundColor
      if (!button.disabled || !button.getAttribute('aria-label') || box.opacity !== '1' ||
          box.backgroundColor !== expectedBackground || box.borderWidth !== '0px' ||
          icon.opacity !== '0.76' || icon.color !== color || icon.stroke !== color) {
        issues.push([key, box.backgroundColor, box.borderWidth, box.opacity, icon.color, icon.stroke, icon.opacity])
      }
      if (button.offsetWidth !== side || button.offsetHeight !== side ||
          icon.width !== iconSide + 'px' || icon.height !== iconSide + 'px' ||
          (type === 'floating' ? parseFloat(box.borderRadius) < side / 2 : box.borderRadius !== radius + 'px')) {
        issues.push([key, box.width, box.height, box.borderRadius, icon.width, icon.height])
      }
    }
    return { actual: actual.sort(), issues }
  })
  assert.deepEqual(actual, expected, theme + ' IconButton variants')
  assert.deepEqual(issues, [])
  console.log(theme, 'IconButton Disabled:', actual.length)
}

async function checkCatalogGeometry(page, open) {
  const viewport = page.viewportSize()
  try {
    await page.setViewportSize({ width: 320, height: 640 })
    await open('layout-researchrow--default', '[data-slot=research-row]')
    const row = page.locator('[data-slot=research-row]')
    await row.hover()
    assert(await row.evaluate(el => el.offsetHeight === 44 && el.offsetWidth <= el.parentElement.clientWidth),
      'Research row must stay inside its list on a narrow screen')
    await open('navigation-pagination--default', '[data-slot=pagination]')
    const pagination = page.locator('[data-slot=pagination]')
    assert(await pagination.evaluate(nav => {
      const list = nav.querySelector('ul')
      return getComputedStyle(list).listStyleType === 'none' && list.scrollWidth <= nav.clientWidth &&
        [...nav.querySelectorAll('a svg')].every(svg => {
          const button = svg.closest('a').getBoundingClientRect()
          const icon = svg.getBoundingClientRect()
          return button.width === button.height && Math.abs(icon.left + icon.right - button.left - button.right) < 2
        })
    }), 'Pagination must fit and center its arrows at 320px')
    await open('overlays-alertdialog--default&args=initialOpen:true', 'button')
    const dialog = page.getByRole('alertdialog')
    await dialog.waitFor()
    assert(await dialog.evaluate(el => el.offsetWidth <= innerWidth - 32), 'Alert dialog side margins')
    await page.setViewportSize({ width: 320, height: 300 })
    await open('overlays-aiconsentpopover--default', 'textarea')
    const consent = page.locator('[data-slot=popover-content]')
    await consent.waitFor()
    await page.waitForFunction(() => {
      const rect = document.querySelector('[data-slot=popover-content]')?.getBoundingClientRect()
      return rect && rect.top >= 0 && rect.bottom <= innerHeight && rect.height > 0
    })
  } finally {
    await page.setViewportSize(viewport)
  }
  for (const story of ['default', 'filled']) {
    await open('iconography-icons--' + story, 'li')
    assert(await page.locator('#storybook-root li > :first-child').evaluateAll(icons =>
      icons.length > 0 && icons.every(icon => icon.clientWidth === 20 && icon.clientHeight === 20)
    ), 'Icon grid ' + story)
  }
}

// Walk standalone stories with their own decorators, including portal-only examples.
async function checkCatalog(browser, base) {
  const { stories } = JSON.parse(readFileSync('storybook-static/svod-catalog.json', 'utf8'))
  const queue = stories.flatMap(({ id }) => ['light', 'dark'].map(theme => ({ id, theme })))
  const total = queue.length
  // Docs render examples outside story decorators, so Canvas alone cannot catch their failures.
  const index = JSON.parse(readFileSync('storybook-static/index.json', 'utf8'))
  const docs = Object.values(index.entries).filter(entry => entry.type === 'docs')
  queue.push(...docs.map(({ id }) => ({ id, docs: true })))
  const failures = []
  async function worker() {
    const page = await browser.newPage({ reducedMotion: 'reduce' })
    // Stories use fixtures. Do not send requests to external services.
    await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort())
    let current
    page.on('pageerror', error => failures.push([current, error.message]))
    while (queue.length) {
      current = queue.shift()
      const { id, theme } = current
      try {
        if (current.docs) {
          await page.goto(base + 'iframe.html?viewMode=docs&id=' + id, { waitUntil: 'domcontentloaded' })
          await page.locator('#storybook-docs h1').first().waitFor({ timeout: 20000 })
          continue
        }
        await page.goto(base + 'iframe.html?viewMode=story&id=' + id + '&globals=theme:' + theme,
          { waitUntil: 'domcontentloaded' })
        await page.waitForFunction(mode =>
          document.body.matches('.sb-show-errordisplay, .sb-show-nopreview') ||
          (document.documentElement.dataset.theme === mode && document.querySelector('#storybook-root > *')),
        theme, { timeout: 15000 })
        const problems = await page.evaluate(async () => {
          await document.fonts.ready
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          if (document.body.matches('.sb-show-errordisplay, .sb-show-nopreview')) {
            return [document.querySelector('#error-message')?.textContent || 'Preview unavailable']
          }
          const root = getComputedStyle(document.documentElement)
          return ['--app-text', '--app-bg', '--app-surface', '--app-border', '--app-link',
            '--app-input-bg', '--app-action-hover', '--app-scrollbar-thumb', '--control-md-padding',
            '--secondary', '--fill-hover', '--primary', '--app-shadow', '--app-font-text']
            .filter(name => !root.getPropertyValue(name).trim())
        })
        if (problems.length) failures.push([current, problems])
      } catch (error) {
        failures.push([current, error.message])
      }
    }
    await page.close()
  }
  await Promise.all(Array.from({ length: 4 }, worker))
  assert.deepEqual(failures, [])
  console.log('Storybook:', total, 'previews in Light and Dark')
  console.log('Storybook Docs:', docs.length)
  return total
}

export async function testStories(themes) {
  const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright')
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_EXECUTABLE || undefined })
  let server
  try {
    server = await preview({
      configFile: false, build: { outDir: 'storybook-static' },
      preview: { host: '127.0.0.1', port: 0 },
    })
    const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } })
    const errors = []
    const summaries = []
    page.on('pageerror', e => errors.push(e.message))
    for (const [index, theme] of ['light', 'dark'].entries()) {
      const open = async (id, selector) => {
        await page.goto(server.resolvedUrls.local[0] + 'iframe.html?viewMode=story&id=' + id + '&globals=theme:' + theme)
        await page.waitForSelector('html[data-theme="' + theme + '"] #storybook-root ' + selector)
        await page.evaluate(() => document.fonts.ready)
      }
      await open('svod-catalog--control-sizes', '[data-row="large"] .sv-combo')
      const result = await page.evaluate(({ tokens, controls, inputs }) => {
        const root = getComputedStyle(document.documentElement)
        const probe = document.createElement('div')
        document.body.append(probe)
        const color = value => {
          probe.style.color = 'color(from ' + value + ' srgb r g b / alpha)'
          const channels = getComputedStyle(probe).color.match(/[\d.]+(?:e-\d+)?/g).map(Number)
          if (channels.length === 3) channels.push(1)
          return channels.map(x => Math.round(x * 255)).join(',')
        }
        const issues = []
        const summary = { matched: 0, missing: 0, different: 0 }
        for (const { web, source, value } of tokens) {
          if (!web) { issues.push([source, 'Missing WEB name']); continue }
          const actual = root.getPropertyValue(web).trim()
          let matches
          if (typeof value === 'number') {
            matches = actual === String(value) + (/^--font-(?:weight-|regular|medium|semibold)/.test(web) ? '' : 'px')
          } else if (value.startsWith('#')) {
            matches = CSS.supports('color', actual) && color(actual) === color(value)
          } else {
            matches = actual.replaceAll('"', "'") === value
          }
          if (matches) summary.matched++
          else {
            summary[actual ? 'different' : 'missing']++
            issues.push([source, web, value, actual])
          }
        }
        for (const [size, metrics] of Object.entries(controls)) {
          const row = document.querySelector('[data-row="' + ({ sm: 'small', md: 'middle', lg: 'large' })[size] + '"]')
          const boxes = row.querySelectorAll('[data-slot="button"], .sv-field, .app-phone-input, [role="tablist"]')
          if (boxes.length !== 9) issues.push([size, boxes.length])
          for (const box of boxes) {
            const css = getComputedStyle(box)
            if (box.matches('[data-slot="input"], .sv-box, [data-slot="select-trigger"]') &&
                [css.paddingLeft, css.paddingRight].some(p => p !== inputs[size].padding + 'px')) {
              issues.push([size, box.className, css.paddingLeft, css.paddingRight])
            }
            if (Math.round(box.getBoundingClientRect().height) !== metrics.height || css.borderRadius !== metrics.radius + 'px') {
              issues.push([size, box.tagName, css.height, css.borderRadius])
            }
          }
        }
        const font = getComputedStyle(document.querySelector('[data-row] input')).fontFamily
        if (!font.includes('Inter Variable') || !document.fonts.check('16px "Inter Variable"', 'СВОД')) issues.push(['Inter', font])
        return { summary, issues }
      }, { tokens: themes[index], controls: figmaTheme.controls, inputs: figmaTheme.inputs })
      console.log(theme, result.summary)
      assert.deepEqual(result.issues, [])
      summaries.push([theme, ...Object.values(result.summary)])
      await checkFocusIndicators(page, theme, open)
      await checkFieldSizes(page, open)
      await open('svod-catalog--control-colors', '.sv-field[data-field-background="gray"]')
      const mismatches = await page.evaluate(() => {
        const probe = document.createElement('div')
        document.body.append(probe)
        return [...document.querySelectorAll('#storybook-root .sv-field[data-field-background="gray"], #storybook-root [data-variant="secondary"]')].filter(el => {
          probe.style.backgroundColor = el.matches(':disabled,[aria-disabled="true"],:has(input:disabled)') ? 'var(--surface-disabled)' : 'var(--surface-02-default)'
          return getComputedStyle(el).backgroundColor !== getComputedStyle(probe).backgroundColor
        }).map(el => [el.tagName, getComputedStyle(el).backgroundColor])
      })
      assert.deepEqual(mismatches, [])

      const checkSurface = async (target, token) => {
        const [actual, expected, opacity] = await target.evaluate(async (el, variable) => {
          await Promise.all(el.getAnimations().filter(a => a.transitionProperty === 'background-color').map(a => a.finished))
          const probe = document.createElement('div')
          probe.style.backgroundColor = 'var(' + variable + ')'
          document.body.append(probe)
          const expected = getComputedStyle(probe).backgroundColor
          probe.remove()
          const style = getComputedStyle(el)
          return [style.backgroundColor, expected, style.opacity]
        }, token)
        assert.equal(actual, expected, theme + ' ' + token + ' ' + target)
        assert.equal(opacity, '1', theme + ' ' + target)
      }
      await checkSurface(page.locator('#storybook-root main'), '--semantic-layers-page')
      for (const [tone, layer] of [['success', 'success'], ['warning', 'warning'], ['info', 'info'], ['danger', 'danger']]) {
        const tag = page.locator('#storybook-root [data-slot="tag"][data-tone="' + tone + '"]')
        await checkSurface(tag, '--semantic-layers-' + layer + '-low')
        assert(await tag.evaluate(el => {
          const probe = document.createElement('span')
          probe.style.color = 'var(--app-text)'
          document.body.append(probe)
          const matches = getComputedStyle(el).color === getComputedStyle(probe).color
          probe.remove()
          return matches
        }), theme + ' tag ' + tone)
      }
      const actions = page.locator('#storybook-root [aria-label="Действия"]')
      for (const [variant, role] of [['default', 'brand'], ['destructive', 'danger']]) {
        const button = actions.locator('[data-variant="' + variant + '"]')
        const token = '--primitive-background-' + role
        await checkSurface(button, token)
        await button.hover()
        await checkSurface(button, token + (role === 'brand' ? '-pressed' : '-hover'))
        await page.mouse.down()
        await checkSurface(button, token + '-pressed')
        await page.mouse.up()
        await page.mouse.move(0, 0)
      }
      const link = actions.locator('[data-variant="link"]')
      for (const [state, expected] of [['default', figmaTheme[theme].link], ['hover', figmaTheme[theme].linkHover]]) {
        if (state === 'hover') await link.hover()
        const actual = await link.evaluate(async el => {
          await Promise.all(el.getAnimations().map(a => a.finished))
          return getComputedStyle(el).color
        })
        const rgb = expected.slice(1).match(/../g).map(channel => parseInt(channel, 16))
        assert.equal(actual, 'rgb(' + rgb.join(', ') + ')', theme + ' link ' + state)
      }
      await page.mouse.move(0, 0)

      for (const [story, token, hover] of [
        ['default', '--surface-01-default', '--surface-02-hover'],
        ['gray', '--surface-02-default', '--surface-02-pressed'],
      ]) {
        await open('form-input--' + story, '[data-slot="input"]')
        const input = page.locator('#storybook-root [data-slot="input"]')
        await checkSurface(input, token)
        await input.hover()
        await checkSurface(input, hover)
        await input.focus()
        await checkSurface(input, '--surface-01-default')
        await page.mouse.move(0, 0)
      }
      await open('form-checkbox--default', '.sv-choice-icon')
      const checkbox = page.locator('#storybook-root .sv-choice-icon')
      await checkSurface(checkbox, '--surface-01-default')
      await checkbox.hover()
      await checkSurface(checkbox, '--surface-02-default')
      await checkbox.click()
      await page.waitForFunction(() => new FormData(document.querySelector('#storybook-root form')).has('report'))
      await checkSurface(checkbox, '--primitive-background-brand')
      assert(await checkbox.evaluate(el => {
        const mark = el.querySelector('svg')
        return el.offsetWidth === 16 && el.offsetHeight === 16 &&
          mark?.classList.contains('lucide-check') && Math.round(mark.getBoundingClientRect().width) === 12
      }))
      await page.keyboard.press('Space')
      assert.equal(await page.getByRole('checkbox').isChecked(), false)
      await page.mouse.move(0, 0)
      await open('form-checkbox--indeterminate', '.sv-choice-icon[data-state=indeterminate]')
      await checkSurface(checkbox, '--primitive-background-brand')
      assert(await checkbox.evaluate(el => {
        const mark = el.querySelector('svg')
        return mark?.classList.contains('lucide-minus') && el.getAttribute('aria-checked') === 'mixed'
      }))

      await checkFormControls(page, open)
      await checkReports(page, open)
      await checkCatalogGeometry(page, open)

      const checkInk = async (target, token) => {
        const [actual, expected] = await target.evaluate(async (el, name) => {
          await Promise.all(el.getAnimations().filter(a => a.transitionProperty === 'color').map(a => a.finished))
          const probe = document.createElement('span')
          probe.style.color = 'var(' + name + ')'
          document.body.append(probe)
          const color = getComputedStyle(probe).color
          probe.remove()
          return [getComputedStyle(el).color, color]
        }, token)
        assert.equal(actual, expected, theme + ' ' + token + ' ' + target)
      }
      for (const story of ['actions-button--sign-in', 'actions-iconbutton--default&args=variant:contrast']) {
        await open(story, '.button-contrast')
        const button = page.locator('#storybook-root .button-contrast')
        const iconOnly = story.startsWith('actions-iconbutton')
        for (const state of ['', '-hover', '-pressed']) {
          if (state === '-hover') await button.hover()
          if (state === '-pressed') await page.mouse.down()
          await checkSurface(button, '--primitive-background-contrast' + state)
          await checkInk(iconOnly ? button.locator('svg') : button,
            iconOnly ? '--semantic-icon-inverse' : '--primitive-text-inverse')
        }
        await page.mouse.move(0, 0)
        await page.mouse.up()
      }

      for (const story of ['sidebar', 'collapsed-sidebar', 'account', 'collapsed-account']) {
        const compact = story.startsWith('collapsed-')
        const team = story.endsWith('sidebar')
        await open('components-layout--' + story, '[data-account-trigger]')
        const trigger = page.locator('#storybook-root [data-account-trigger]')
        const metrics = await trigger.evaluate(el => {
          const avatar = el.querySelector('[aria-hidden="true"]')
          return [el.offsetHeight, getComputedStyle(el).borderRadius, avatar.offsetWidth, avatar.offsetHeight]
        })
        assert.deepEqual(metrics, [36, '8px', team ? 28 : 24, team ? 28 : 24], story)
        if (!team) {
          const avatar = trigger.locator('[aria-hidden="true"]').first()
          await checkSurface(avatar, '--primitive-background-contrast')
          await checkInk(avatar, '--primitive-text-inverse')
        }
        if (compact) {
          assert.equal((await trigger.boundingBox()).width, 36)
          assert(await trigger.getAttribute('aria-label'))
        }
        if (team) await checkSurface(trigger, '--surface-01-default')
        else assert.equal(await trigger.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)')
        const bounds = await trigger.boundingBox()
        await trigger.hover()
        await checkSurface(trigger, '--surface-01-hover')
        assert.deepEqual(await trigger.boundingBox(), bounds, story + ' hover')
        // Radix opens on pointerdown. Exercise :active without opening the menu first.
        const session = await page.context().newCDPSession(page)
        try {
          await session.send('DOM.enable')
          await session.send('CSS.enable')
          const { root } = await session.send('DOM.getDocument')
          const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#storybook-root [data-account-trigger]' })
          await session.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['active', 'hover'] })
          await checkSurface(trigger, '--surface-01-pressed')
        } finally {
          await session.detach()
        }
        await trigger.click()
        await page.getByRole('menu').waitFor()
        await page.mouse.move(0, 0)
        assert.equal(await trigger.getAttribute('aria-expanded'), 'true')
        await checkSurface(trigger, '--semantic-layers-page')
        assert(await trigger.evaluate((el, mode) => {
          const probe = document.createElement('span')
          const tint = mode === 'dark' ? '--core-white-default' : '--core-gray-24'
          probe.style.backgroundImage = 'linear-gradient(color-mix(in srgb, var(' + tint + ') 8%, transparent) 0 0)'
          el.append(probe)
          const expected = getComputedStyle(probe).backgroundImage
          probe.remove()
          return expected !== 'none' && getComputedStyle(el).backgroundImage === expected
        }, theme), story + ' open overlay')
        await page.keyboard.press('Escape')
        await page.getByRole('menu').waitFor({ state: 'hidden' })
        assert.equal(await trigger.getAttribute('aria-expanded'), 'false')
      }

      await open('layout-card--default', '[data-slot="card"]')
      await checkSurface(page.locator('#storybook-root [data-slot="card"]'), '--surface-01-default')

      await open('actions-button--on-muted-surface', '[aria-busy="true"]')
      await checkSurface(page.locator('#storybook-root [data-slot="button"][aria-busy="true"]'), '--surface-02-default')
      await checkSurface(page.locator('#storybook-root [data-slot="button"]:disabled:not([aria-busy])'), '--surface-disabled')

      await open('actions-iconbutton--disabled', 'button[data-icon-button-type]')
      await checkDisabledIconButtons(page, theme)

      await open('layout-resourcecards--default', 'article a[data-slot="button"]')
      const grid = page.locator('#storybook-root article').first().locator('..')
      assert.deepEqual(await grid.evaluate(el => [el.offsetWidth, el.offsetHeight]), [1040, 186])
      const cards = grid.locator(':scope > *')
      assert.equal(await cards.count(), 3)
      const checkCardGaps = async axis => {
        const gaps = await cards.evaluateAll((items, direction) => {
          const boxes = items.map(item => item.getBoundingClientRect())
          return boxes.slice(1).map((box, i) =>
            direction === 'columns' ? box.left - boxes[i].right : box.top - boxes[i].bottom)
        }, axis)
        for (const gap of gaps) assert(Math.abs(gap - 4) < 0.01, theme + ' ResourceCards ' + axis + ': ' + gap)
      }
      await checkCardGaps('columns')
      for (const card of await cards.all()) await checkSurface(card, '--surface-02-default')
      const reports = grid.getByRole('link', { name: 'Смотреть отчёты' })
      const soon = grid.getByRole('button', { name: 'Скоро появится' })
      assert(await soon.isDisabled())
      await checkSurface(soon, '--surface-disabled')
      await checkSurface(reports, '--surface-02-default')
      assert.equal(await reports.evaluate(el => getComputedStyle(el).borderWidth), '0px')
      await page.keyboard.press('Tab')
      assert(await reports.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none'))
      await reports.hover()
      await checkSurface(reports, '--surface-02-hover')
      await page.mouse.down()
      await checkSurface(reports, '--surface-02-pressed')
      await page.mouse.move(0, 0)
      await page.mouse.up()
      const guide = grid.getByRole('link', { name: /Создайте первый опрос/ })
      await guide.hover()
      await checkSurface(guide, '--surface-01-hover')
      await page.mouse.down()
      await checkSurface(guide, '--surface-01-pressed')
      await page.mouse.move(0, 0)
      await page.mouse.up()
      await page.setViewportSize({ width: 375, height: 900 })
      assert(await grid.evaluate(el => el.scrollWidth <= el.clientWidth && el.children[1].offsetTop > el.children[0].offsetTop))
      await checkCardGaps('rows')
      await page.setViewportSize({ width: 1440, height: 1100 })
    }
    assert.deepEqual(errors, [])
    const previews = process.argv.includes('--all') ? await checkCatalog(browser, server.resolvedUrls.local[0]) : 0
    if (process.argv.includes('--report')) {
      const table = rows => rows.map(row => '| ' + row.join(' | ') + ' |').join('\n')
      writeFileSync('design/audit.md', [
        '# Сверка переменных Figma со Storybook', '',
        'Команда `npm run design:browser -- --report` сверяет переменные из снимка Tokens с вычисленными значениями Storybook. В обеих темах она проверяет размеры контролов, заливки полей, состояния кнопок и расположение карточек на широком и узком экранах.', '',
        '| Тема | Совпало | Нет на :root | Отличается |',
        '| --- | ---: | ---: | ---: |', table(summaries), '',
        ...(previews ? ['Проверено открытие историй в Light и Dark. Всего запусков — ' + previews + '.', ''] : []),
        'Расхождения значений Tokens с геометрией мастеров показывает `npm run design:audit`. Инструкция по обновлению снимка находится в [регламенте](../docs/DESIGN_SYNC.md).', '',
      ].join('\n'))
    }
  } finally {
    await browser.close()
    await server?.close()
  }
}
