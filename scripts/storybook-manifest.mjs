import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { collectComponents } from './storybook-inventory.mjs';
import { collectStories } from './storybook-stories.mjs';
import { figmaNodes, figmaDesignsFor } from '../storybook/figma.ts';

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
writeFileSync(resolve(output, 'svod-catalog.json'), JSON.stringify({ components, stories }, null, 2) + '\n');
console.log(`Каталог СВОДа: ${components.length} React-экспортов, ${stories.length} историй, ${stories.reduce((total, story) => total + story.figma.length, 0)} ссылок на Figma`);
