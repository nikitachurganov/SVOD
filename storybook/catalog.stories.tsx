import type { Meta } from '@storybook/react-vite';
import { useState } from 'react';
import { Input } from '../src/components/ui/input';
import { figmaFile } from './figma';

declare const __SVOD_COMPONENTS__: { component: string; source: string }[];
declare const __SVOD_STORIES__: Record<string, { title: string; docsId: string; sources: string[] }>;

export default { id: 'svod-catalog', title: 'Docs/Catalog', parameters: { layout: 'fullscreen' } } satisfies Meta;

const pages = new Map<string, { title: string; sources: string[] }>();
for (const { docsId, title, sources } of Object.values(__SVOD_STORIES__)) {
  if (title !== 'Docs/Catalog') pages.set(docsId, { title, sources });
}

const entries = [...pages].sort(([, a], [, b]) => a.title.localeCompare(b.title)).map(([id, page]) => {
  const names = __SVOD_COMPONENTS__.filter(({ source }) => page.sources.includes(source)).map(({ component }) => component);
  return { ...page, id, search: [page.title, ...page.sources, ...names].join(' ').toLowerCase() };
});

function CatalogueView() {
  const [query, setQuery] = useState('');
  const term = query.trim().toLowerCase();
  const rows = entries.filter(({ search }) => search.includes(term));
  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="mb-1 text-3xl font-semibold">Базовые компоненты СВОДа</h1>
      <p className="mb-4">Найдите компонент по названию, разделу или пути к исходнику.</p>
      <a className="mb-5 inline-block underline" href={figmaFile} target="_blank" rel="noreferrer">Файл СВОДа в Figma</a>
      <label className="mb-5 block max-w-lg">
        <span className="mb-2 block font-medium">Компонент или путь</span>
        <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <p className="mb-3 text-sm" role="status">Найдено {rows.length} из {entries.length}</p>
      <ul className="list-none p-0">
        {rows.map(({ title, id, sources }) => (
          <li key={id} className="grid gap-1 border-t border-border py-3 md:grid-cols-[1fr_1.4fr]">
            <a href={'./?path=/docs/' + id} target="_top" className="font-medium underline">{title.replace('/', ' / ')}</a>
            <div>{sources.map((source) => <code key={source} className="block break-all text-xs">{source}</code>)}</div>
          </li>
        ))}
      </ul>
    </main>
  );
}

export const Components = { name: 'Components and Source Files', render: () => <CatalogueView /> };
