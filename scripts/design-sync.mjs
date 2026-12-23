import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { files, links, query } from './figma-export.mjs'
import { figmaVariants } from '../storybook/figmaVariants.ts'

const [command, arg] = process.argv.slice(2)
const read = path => readFileSync(path, 'utf8').replaceAll('\r\n', '\n')
const json = path => JSON.parse(read(path))
if (command === '--query') {
  console.log(query(arg))
  process.exit(0)
}

const output = new Map()
const digest = rows => createHash('sha256').update(JSON.stringify(rows)).digest('hex')
const expected = Object.entries(figmaVariants).map(([id, set]) => [
  id, set.key, set.rows.map(([node, ...values]) =>
    [node, set.props.map((key, i) => key + '=' + values[i]).join(', ')]),
])
const refreshing = command === '--refresh'
// IconButton also offers XS and Compact, with the same states as S.
const buttonStates = figmaVariants['1:4352'].rows.map(([, ...props]) => props)
const iconStates = figmaVariants['1:5088'].rows.map(([, ...props]) => props)
const extraIconSizes = buttonStates.filter(([, size]) => size === 'S')
  .flatMap(([type, , state, toggled]) => ['XS', 'Compact'].map(size => [type, size, state, toggled]))
assert.deepEqual(iconStates.sort(), [...buttonStates, ...extraIconSizes].sort(),
  'Сверьте Type, Size, State и isToggled у Button и IconButton')

function verifyMasters() {
  assert(arg, 'Укажите каталог с четырьмя ответами Figma. См. docs/DESIGN_SYNC.md')
  const { ids, variants, controls } = json(join(arg, 'masters.export.json'))
  const service = json(join(arg, 'service.export.json'))
  assert.deepEqual(ids, links(files.kit))
  assert.deepEqual(service.ids, links(files.service))
  assert.equal(variants.length, expected.length)
  for (const [i, row] of expected.entries()) {
    assert.deepEqual(variants[i], row, 'Сверьте набор ' + row[0] + ' в storybook/figmaVariants.ts')
  }
  const { sets, keys, controls: bindings } = json(join(arg, 'kit.json'))
  assert.deepEqual(sets.map(([id]) => id), ['1:4352', '1:5167'])
  for (const [id, name, states] of sets) {
    const original = { Button: '1:4352', Input: '1:5167' }[name]
    assert(original === id, 'Проверьте набор ' + id)
    assert.deepEqual(states, figmaVariants[original].rows.map(([, ...values]) =>
      figmaVariants[original].props.map((key, i) => key + '=' + values[i]).join(', ')), name)
  }
  assert(keys.length, 'Нет привязок к Tokens')
  const local = new Map()
  for (const [key, remote, node] of keys) {
    const id = source.keys[key]
    local.set(remote, id)
    assert(id, 'Проверьте источник переменной ' + key + ' в ' + node)
    assert(tokens[0].byId.has(id), 'Нет переменной ' + id)
  }
  return { kit: ids, service: service.ids, variants: digest(variants), controls,
    tokensFile: files.tokens, bindings: bindings.map(([set, size, ...refs]) =>
      [set, size, ...refs.map(ref => local.get(ref))]) }
}
const source = refreshing ? json(join(arg, 'tokens.json')) : null
function snapshot(name) {
  const path = 'design/' + name + '.json'
  const collections = refreshing ? source.groups : json(path)
  const required = ['Core', 'Semantic', 'Size', 'Radius', 'Spacing', 'Typography']
  for (const group of required) {
    assert(collections.some(c => c.name === group && c.rows.length), name + ': нет коллекции ' + group)
  }
  if (refreshing) output.set(path, '[\n' + collections.map(({ name, modes, rows }) =>
    '  {"name": ' + JSON.stringify(name) + ', "modes": ' + JSON.stringify(modes) + ', "rows": [\n' +
    rows.map(row => '    ' + JSON.stringify(row)).join(',\n') + '\n  ]}').join(',\n') + '\n]\n')
  const byId = new Map()
  for (const { name: group, modes, rows } of collections) {
    assert.deepEqual(modes, group === 'Semantic' ? ['Light', 'Dark'] : [group === 'Core' ? 'Hex' : 'Value'], 'Проверьте режимы ' + group)
    for (const [id, label, syntax, ...values] of rows) {
      assert(!byId.has(id) && values.length === modes.length, group + '/' + label)
      const web = syntax.match(/^var\((--[\w-]+)[,)]/)?.[1]
      byId.set(id, { id, group, label, web, values, byId })
    }
  }
  return [...byId.values()]
}

const tokens = snapshot('tokens')
const active = new Map()
for (const token of tokens) {
  // Keep the entire role path for variables without a WEB code syntax.
  // Figma exports Border/warning with the same WEB name as Border/warning-alpha.
  if (token.label === 'Border/warning' && token.web === '--primitive-border-warning') token.web = undefined
  // Duplicated Figma variables retain the original WEB syntax until renamed.
  const state = token.label.match(/^Layers\/Layer-main-(hover|pressed)$/)?.[1]
  if (state && token.web === '--surface-01-default') token.web = '--surface-01-' + state
  if (!token.web) {
    assert(['Core', 'Semantic'].includes(token.group) && /^[\w/-]+$/.test(token.label), token.label)
    token.web = '--' + token.group.toLowerCase() + '-' + token.label.toLowerCase().replaceAll('/', '-')
  }
  assert(!active.has(token.web), 'Повтор WEB ' + token.web)
  active.set(token.web, token)
}

// Check both names: Figma can retain a previous WEB syntax after a rename.
const gray = Array.from({ length: 24 }, (_, i) => {
  const step = String(i + 1).padStart(2, '0')
  return ['Gray/' + step, '--core-gray-' + step]
})
assert.deepEqual(tokens.filter(t => t.group === 'Core' && /^(Black|Gray)\//.test(t.label))
  .map(t => [t.label, t.web]).sort(), gray, 'Проверьте единую шкалу Core/Gray в Tokens (Copy)')

function resolve(token, mode, css = false, path = []) {
  assert(!path.includes(token.id), 'Цикл ' + [...path, token.id].join(' → '))
  const value = token.values[token.values.length === 1 ? 0 : mode]
  if (typeof value === 'number') {
    assert(Number.isFinite(value))
    return css && !token.web.startsWith('--font-weight-') ? value + 'px' : value
  }
  if (value === 'Inter') return "'Inter Variable', system-ui, sans-serif"
  const weights = { Regular: 400, Medium: 500, 'Semi Bold': 600 }
  if (Object.hasOwn(weights, value)) return weights[value]
  if (/^#[\da-f]{6}([\da-f]{2})?$/.test(value)) return value
  const [ref, opacity] = Array.isArray(value) ? value : [value]
  assert(typeof ref === 'string' && ref.startsWith('@'), 'Значение ' + token.label)
  const target = token.byId.get(ref.slice(1))
  assert(target, 'Нет ссылки ' + ref + ' из ' + token.label)
  const result = css ? 'var(' + target.web + ')' : resolve(target, mode, false, [...path, token.id])
  if (css) assert(active.has(target.web), 'Нет CSS для ' + ref)
  if (opacity === undefined) return result
  assert(Number.isFinite(opacity) && opacity >= 0 && opacity <= 100)
  if (css) return 'color-mix(in srgb, ' + result + ' ' + opacity + '%, transparent)'
  assert(/^#[\da-f]{6}$/.test(result))
  return result + Math.round(opacity * 255 / 100).toString(16).padStart(2, '0')
}
const verified = refreshing ? verifyMasters() : json('design/verified.json')
assert.deepEqual(verified.kit, links(files.kit), 'Обновите сверку узлов библиотеки')
assert.deepEqual(verified.service, links(files.service), 'Обновите сверку экранов')
assert.equal(verified.variants, digest(expected), 'Обновите сверку вариантов')
if (refreshing) output.set('design/verified.json', JSON.stringify(verified, null, 2) + '\n')

assert.equal(verified.tokensFile, files.tokens, 'Обновите снимок Tokens')
assert.equal(verified.bindings.length, 6)
const get = (name, mode = 0) => {
  const token = active.get('--' + name)
  assert(token, 'Нет токена ' + name)
  return resolve(token, mode)
}

const controls = {}
const inputs = {}
const controlRefs = {}
for (const [size, key] of [['S', 'sm'], ['M', 'md'], ['L', 'lg']]) {
  const rows = ['1:4352', '1:5167', '1:5271', '1:5088'].map(id => {
    const row = verified.controls.find(r => r[0] === id && r[3] === size)
    assert(row && row.slice(4).every(Number.isFinite), id + ' ' + size)
    return row.slice(4)
  })
  const [button, input, select, icon] = rows
  assert.deepEqual(select, input)
  assert.deepEqual(icon.slice(0, 2), button.slice(0, 2))
  const refs = ['1:4352', '1:5167'].map(id => {
    const binding = verified.bindings.find(row => row[0] === id && row[1] === size)
    assert(binding && binding.length === 6, id + ' ' + size)
    return binding.slice(2).map((tokenId, i) => {
      const token = tokens[0].byId.get(tokenId)
      assert.equal(token?.group, ['Size', 'Radius', 'Spacing', 'Spacing'][i])
      return token.web
    })
  })
  const metrics = ['height', 'radius', 'padding', 'gap']
  for (const [prefix, target, master, names] of [
    ['control', controls, button, refs[0]], ['input', inputs, input, refs[1]],
  ]) {
    const values = names.map(web => get(web.slice(2)))
    assert.deepEqual(values, master, 'Сверьте геометрию ' + prefix + ' ' + size)
    controlRefs[prefix + '-' + key] = Object.fromEntries(metrics.map((name, i) => [name, names[i]]))
    target[key] = Object.fromEntries(metrics.map((name, i) => [name, values[i]]))
  }
}

const light = [], dark = [], shared = [], sharedDark = []
for (const [web, token] of active) {
  for (const mode of [0, 1]) resolve(token, mode)
  const day = resolve(token, 0, true)
  const night = resolve(token, 1, true)
  const common = /^(Core|Semantic|Size|Spacing)$/.test(token.group) && !web.startsWith('--app-')
  const base = common ? shared : light
  base.push('  ' + web + ': ' + day + ';')
  if (night !== day) (common ? sharedDark : dark).push('  ' + web + ': ' + night + ';')
}
for (const [size, metrics] of Object.entries(controlRefs)) {
  for (const [name, value] of Object.entries(metrics)) {
    light.push('  --' + size + '-' + name + ': var(' + value + ');')
  }
}
const header = 'Generated by npm run design:sync from design/.'
const block = (selector, rows) => selector + ' {\n' + rows.join('\n') + '\n}\n'
output.set('src/figma-color-tokens.css', '/* ' + header + ' */\n' + [
  block(':root', shared), block("html[data-theme='dark']", sharedDark),
  block(":root:not([data-design='classic'])", light),
  block("html[data-theme='dark']:not([data-design='classic'])", dark),
].join('\n'))

const roles = {
  primary: 'primitive-background-brand', primaryHover: 'primitive-background-brand-hover',
  primaryPressed: 'primitive-background-brand-pressed', onPrimary: 'primitive-text-on-brand',
  primaryContainer: 'semantic-layers-brand-low', link: 'semantic-text-link', linkHover: 'semantic-text-link-hover',
  info: 'primitive-text-info', success: 'primitive-text-success', warning: 'primitive-text-warning', error: 'primitive-text-error',
  text: 'app-text', textSecondary: 'app-text-secondary', textPlaceholder: 'app-text-placeholder', textDisabled: 'app-text-disabled',
  surface: 'surface-01-default', card: 'surface-01-default', disabled: 'surface-disabled',
  elevated: 'surface-01-default', pill: 'surface-02-default',
  hover: 'surface-01-hover', border: 'app-border', split: 'app-border-secondary',
  inkDark: 'primitive-text-always-dark', inkLight: 'primitive-text-always-white',
  ...Object.fromEntries(['Success', 'Warning', 'Error', 'Info'].flatMap(status =>
    [['Bg', 'background'], ['Border', 'border']].map(([suffix, role]) =>
      ['color' + status + suffix, 'primitive-' + role + '-' + status.toLowerCase()]))),
}
function palette(mode) {
  return Object.fromEntries(Object.entries({
    ...roles, onPrimaryContainer: mode ? 'core-orange-extra-light' : 'core-orange-extra-dark',
    canvas: 'semantic-layers-page',
  }).map(([role, name]) => [role, get(name, mode)]))
}
const theme = {
  light: palette(0), dark: palette(1), controls, inputs,
  // Canvas renderers need resolved colours, including alpha, instead of CSS custom properties.
  chart: ['primitive-background-brand', 'semantic-surface-blue', 'semantic-surface-success',
    'semantic-surface-warning', 'semantic-layers-violet-default', 'semantic-layers-pink-default',
    'core-green-pressed', 'core-gray-12'].map(name => get(name)),
  font: get('app-font-text'), fontSize: get('text-sm'), chartFontSize: get('text-xs'), fontWeight: get('font-regular'),
  menuHeight: get('size-40'), menuPadding: get('space-8px'), cellPadding: get('space-12px'),
  titleSize: get('text-lg'), titleLineHeight: get('text-lg--line-height') / get('text-lg'),
  radii: ['xs','sm','md','lg'].map(size => get('radius-' + size)),
}
output.set('src/shared/context/figma-theme.ts', '// ' + header + '\nexport const figmaTheme = ' +
  JSON.stringify(theme, null, 2) + ' as const;\n')

for (const file of ['src/brand-tokens.css', 'src/shadcn.css', 'src/scrollbars.css']) {
  const css = read(file)
  for (const [, name] of css.matchAll(/var\((--(?:core|primitive|semantic|surface|page|control-(?:sm|md|lg)|size|space|editor)-[\w-]+)/g)) {
    assert(active.has(name) || light.some(line => line.startsWith('  ' + name + ':')), file + ' ссылается на отсутствующую переменную ' + name)
  }
  for (const [, body] of css.matchAll(/^(?::root|html\[data-theme=['"]\w+['"]\]|html\[data-design=['"]new['"]\])\s*\{([^{}]*)\}/gm)) {
    for (const [, name] of body.matchAll(/(--[\w-]+)\s*:/g)) {
      assert(!active.has(name), file + ' дублирует ' + name)
    }
  }
}
// Verify consumers as well as definitions. Include TSX utilities and Storybook previews.
const sources = new Map()
for (const dir of ['src', 'storybook', '.storybook']) {
  for (const path of readdirSync(dir, { recursive: true })) {
    if (!/\.(?:tsx?|css)$/.test(path)) continue
    const file = join(dir, path).replaceAll('\\', '/')
    sources.set(file, output.get(file) ?? read(file))
  }
}
const declared = new Set(), classic = new Set()
for (const [file, source] of sources) {
  const definitions = file.includes('.classic.') ? classic : declared
  for (const [, name] of source.matchAll(/(--[\w-]+)\s*:/g)) definitions.add(name)
}
for (const [file, source] of sources) {
  // A local alias or fallback must not hide a removed library token.
  for (const [, name] of source.matchAll(/(--(?:core|primitive|semantic|surface)-[\w-]+)\b/g)) {
    assert(active.has(name), file + ': нет токена в Tokens (Copy) ' + name)
  }
  for (const [, name] of source.matchAll(/var\(\s*(--[\w-]+)\s*(?=\)|,)/g)) {
    if (/^--(?:ant|radix|tw)-/.test(name)) continue
    if (file.includes('.classic.') && classic.has(name)) continue
    assert(declared.has(name), file + ': нет определения ' + name)
  }
}
for (const [file, content] of output) {
  if (command === '--write' || refreshing) writeFileSync(file, content)
  else if (read(file) !== content) throw Error(file + ' устарел. Выполните npm run design:sync')
}
console.log('Figma: ' + tokens.length + ' tokens, ' + active.size + ' CSS variables, ' +
  expected.length + ' sets, ' + expected.reduce((sum, row) => sum + row[2].length, 0) + ' variants.')
if (command === '--browser') {
  const { testStories } = await import('./test-design.mjs')
  await testStories([0, 1].map(mode => tokens.map(token => ({
    web: token.web, source: token.group + '/' + token.label, value: resolve(token, mode),
  }))))
}
if (command === '--audit') {
  console.table(controls)
  console.table(inputs)
  console.log('Размеры из Tokens совпадают с мастерами Button, Input, Select и IconButton.')
}
