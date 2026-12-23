// Print a read-only Figma Plugin API script for use_figma. No API credentials in the repo.
import { figmaFile, figmaNodes, tokensFile } from '../storybook/figma.ts'
import { figmaVariants } from '../storybook/figmaVariants.ts'

export const files = {
  tokens: tokensFile.split('/')[4],
  kit: figmaFile.split('/')[4],
  service: 'yVoUXpjNKwi4srpF3wqTHx',
}

export function links(fileKey) {
  return [...new Set(Object.values(figmaNodes).flat()
    .filter(([, , file = figmaFile]) => file.split('/')[4] === fileKey)
    .map(([id]) => id))].sort()
}

async function variables(figma) {
  const collections = await figma.variables.getLocalVariableCollectionsAsync()
  const variables = await figma.variables.getLocalVariablesAsync()
  function value(v) {
    if (v?.type === 'VARIABLE_ALIAS') return '@' + v.id.replace(/^VariableID:/, '')
    if (v?.color) return [value(v.color), v.opacity]
    if (typeof v === 'string' || typeof v === 'number') return v
    const channels = [v.r, v.g, v.b, ...(v.a === 1 ? [] : [v.a])]
    if (!channels.every(Number.isFinite)) throw Error('Unsupported value ' + JSON.stringify(v))
    return '#' + channels.map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('')
  }
  const keys = Object.fromEntries(variables.map(v => [v.key, v.id.replace(/^VariableID:/, '')]))
  const groups = collections.map(c => ({
    name: c.name,
    modes: c.modes.map(m => m.name),
    rows: variables.filter(v => v.variableCollectionId === c.id).map(v =>
      [v.id.replace(/^VariableID:/, ''), v.name, v.codeSyntax.WEB || '', ...c.modes.map(m => value(v.valuesByMode[m.modeId]))]),
  }))
  return { groups, keys }
}

async function bindings(figma, ids) {
  figma.skipInvisibleInstanceChildren = false
  const refs = new Map()
  function collect(value, id) {
    if (!value || typeof value !== 'object') return
    if (value.type === 'VARIABLE_ALIAS') {
      if (!refs.has(value.id)) refs.set(value.id, id)
      return
    }
    for (const child of Object.values(value)) collect(child, id)
  }
  const sets = []
  const controls = []
  for (const id of ids) {
    const set = await figma.getNodeByIdAsync(id)
    if (set?.type !== 'COMPONENT_SET') throw Error('Missing component set ' + id)
    sets.push([id, set.name, set.children.map(n => n.name)])
    for (const n of [set, ...set.findAll()]) {
      collect(n.boundVariables, n.id)
      if (n.type === 'TEXT' && n.fills === figma.mixed) {
        for (const part of n.getStyledTextSegments(['fills'])) collect(part.fills, n.id)
      }
      if (n.type !== 'FRAME' || !['Кнопка', 'Контрол'].includes(n.name)) continue
      const variant = n.parent?.type === 'COMPONENT' ? n.parent : n.parent?.parent
      const size = variant?.name.match(/Size=(\w+)/)?.[1]
      const fields = ['height', 'topLeftRadius', 'paddingLeft', 'itemSpacing']
      const values = fields.map(f => n.boundVariables?.[f]?.id?.replace(/^VariableID:/, ''))
      if (!size || !values.every(Boolean) || n.paddingLeft !== n.paddingRight ||
          n.topLeftRadius !== n.cornerRadius) throw Error('Check control ' + n.id)
      controls.push([id, size, ...values])
    }
  }
  const keys = []
  for (const [id, node] of refs) {
    const v = await figma.variables.getVariableByIdAsync(id)
    if (!v?.remote) throw Error('Не опубликованная переменная ' + id + ' в ' + node)
    keys.push([v.key, id.replace(/^VariableID:/, ''), node])
  }
  return { sets, keys, controls: [...new Map(controls.map(row => [JSON.stringify(row), row])).values()] }
}

async function inspect(figma, ids, sets) {
  const nodes = await Promise.all(ids.map(id => figma.getNodeByIdAsync(id)))
  const missing = ids.filter((id, i) => !nodes[i])
  if (missing.length) throw Error('Missing Figma nodes: ' + missing.join(', '))
  const variants = []
  const controls = []
  for (const id of sets) {
    const set = nodes.find(n => n.id === id)
    if (set?.type !== 'COMPONENT_SET') throw Error('Missing set ' + id)
    variants.push([id, set.key, set.children.map(n => [n.id, n.name])])
    if (!['1:4352', '1:5167', '1:5271', '1:5088'].includes(id)) continue
    for (const n of set.children) {
      if (!/^(Type=Primary, Size=\w+, State=Default, isToggled=false|State=Default, Background=White, Size=\w+)$/.test(n.name)) continue
      const f = n.findOne(x => x.type === 'FRAME' && ['Кнопка', 'Контрол'].includes(x.name))
      if (f?.type !== 'FRAME' || f.paddingLeft !== f.paddingRight) throw Error('Check control ' + n.id)
      controls.push([id, n.id, f.id, n.name.match(/Size=(\w+)/)[1], f.height, f.cornerRadius, f.paddingLeft, f.itemSpacing])
    }
  }
  return { ids, variants, controls }
}

export function query(source) {
  if (source === 'tokens') return variables.toString() + '\nreturn await variables(figma)'
  if (source === 'kit') return bindings.toString() + '\nreturn await bindings(figma,' + JSON.stringify(['1:4352', '1:5167']) + ')'
  if (source !== 'masters' && source !== 'service') throw Error('Expected tokens, kit, masters or service')
  const kit = source === 'masters'
  const ids = links(kit ? files.kit : files.service)
  return inspect.toString() + '\nreturn await inspect(figma,' + JSON.stringify(ids) + ',' +
    JSON.stringify(kit ? Object.keys(figmaVariants) : []) + ')'
}
