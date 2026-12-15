import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { collectComponents } from './storybook-inventory.mjs';
import { collectStories } from './storybook-stories.mjs';
import { figmaFile, figmaMapUrl, figmaNodes, figmaDesignsFor } from '../storybook/figma.ts';
import { figmaVariants } from '../storybook/figmaVariants.ts';
import { buildComponentMap } from '../storybook/componentMap.ts';

const root = process.cwd();
const output = resolve(root, 'storybook-static');
const index = JSON.parse(readFileSync(resolve(output, 'index.json'), 'utf8')).entries;
const storyMetadata = collectStories(root);
const sourceIndex = new Map();
const seenFigma = new Set();
const stories = Object.values(index).filter(({ type }) => type === 'story').map(({ id, title, name }) => {
  const definition = storyMetadata[id];
  if (!definition) throw new Error('В исходниках отсутствует история ' + id);
  const docsPath = index[definition.docsId] ? '?path=/docs/' + definition.docsId : undefined;
  if (title !== 'Docs/Catalog' && !docsPath) throw new Error('Нет документации для ' + title);
  const story = {
    id, title, name, docsPath, file: definition.file,
    path: '?path=/story/' + id,
    figma: figmaDesignsFor(id).map(({ type: _type, ...design }) => design),
  };
  if (story.figma.length) seenFigma.add(id);
  for (const source of definition.sources) {
    const matches = sourceIndex.get(source) ?? [];
    matches.push(id);
    sourceIndex.set(source, matches);
  }
  return story;
});

for (const id of Object.keys(figmaNodes)) {
  if (!seenFigma.has(id)) throw new Error('Связь с Figma указывает на отсутствующую историю ' + id);
}

const components = collectComponents(root, storyMetadata).map((component) => ({
  ...component,
  stories: sourceIndex.get(component.source) ?? [],
}));
const knownSources = new Set(components.map(({ source }) => source));
for (const source of sourceIndex.keys()) {
  if (!knownSources.has(source)) throw new Error('История указывает на отсутствующий TSX-исходник ' + source);
}
const mappings = buildComponentMap(figmaNodes, figmaFile, storyMetadata, components);
const variantIds = new Set();
for (const [id, set] of Object.entries(figmaVariants)) {
  const owners = mappings.filter(row => row.nodeId === id && row.componentSetKey === set.key);
  if (owners.length !== 1) throw new Error('Проверьте основную историю набора ' + set.name);
  const combinations = new Set();
  for (const [variantId, ...values] of set.rows) {
    const key = JSON.stringify(values);
    if (variantIds.has(variantId) || combinations.has(key) || values.length !== set.props.length || values.some(v => !v)) {
      throw new Error('Проверьте вариант ' + variantId + ' в ' + set.name);
    }
    variantIds.add(variantId);
    combinations.add(key);
  }
}
writeFileSync(resolve(output, 'svod-catalog.json'), JSON.stringify({ components, stories, mappings }, null, 2) + '\n');
const table = [
  '# СВОД · Figma ↔ React',
  '',
  `[Таблица в Figma](${figmaMapUrl}) · [Поиск по ${variantIds.size} вариантам](http://127.0.0.1:6006/?path=/story/svod-catalog--figma-map) · [Сравнить размеры](http://127.0.0.1:6006/?path=/story/svod-catalog--control-sizes)`,
  '',
  '| Figma | React | Применение | Storybook |',
  '|---|---|---|---|',
  ...mappings.map(({ name, nodeId, url, storyId, component, source, usage }) => {
    const target = source.startsWith('src/') ? `[${component}](../${source})` : `${component} (${source})`;
    return `| [${name} · ${nodeId}](${url}) | ${target} | ${usage} | [${storyId}](http://127.0.0.1:6006/?path=/story/${storyId}) |`;
  }),
];
writeFileSync(resolve(output, 'svod-mapping.md'), table.join('\n') + '\n');
console.log(`Каталог СВОДа: ${components.length} React-экспортов, ${stories.length} историй, ${stories.reduce((total, story) => total + story.figma.length, 0)} ссылок на Figma`);
