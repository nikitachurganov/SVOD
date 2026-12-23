import type { Meta } from '@storybook/react-vite';
import { useState } from 'react';
import { expect } from 'storybook/test';
import { Input as CatalogInput, InputNumber } from '@/components/ui/fields/text';
import { Select as CatalogSelect } from '@/components/ui/fields/select';
import { Input } from '../src/components/ui/input';
import { Tag } from '@/components/ui/tag';
import { IconButton } from '@/components/ui/icon-button';
import { Plus } from 'lucide-react';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Tabs } from '@/components/ui/tabs';
import { AppButton } from '@/shared/ui/AppButton';
import { figmaTheme } from '@/shared/context/figma-theme';
import { PhoneInput } from '@/shared/ui/PhoneInput';
import { AutoGrowInput } from '@/shared/ui/form-builder/AutoGrowInput';
import { figmaFile, figmaMapUrl, figmaNodes, tokensFile } from './figma';
import { buildComponentMap } from './componentMap';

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
      <nav className="mb-5 flex flex-wrap gap-4 underline">
        <a href="./?path=/story/svod-catalog--figma-map" target="_top">Figma ↔ React</a>
        <a href="./?path=/story/svod-catalog--control-sizes" target="_top">Размеры элементов</a>
        <a href={figmaFile} target="_blank" rel="noreferrer">Компоненты в Figma</a>
        <a href={tokensFile} target="_blank" rel="noreferrer">Токены в Figma</a>
      </nav>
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

const mappings = buildComponentMap(figmaNodes, figmaFile, __SVOD_STORIES__, __SVOD_COMPONENTS__)
  .sort((a, b) => a.storyId.localeCompare(b.storyId));

const variants = mappings.flatMap(row => row.variants.map(item => {
  const props = Object.entries(item.props).map(([k, v]) =>
    typeof v === 'boolean' ? (v ? k : k + '={false}') : k + '=' + JSON.stringify(v)
  ).join(' ');
  return {
    ...row, ...item,
    usage: props ? [item.propsTarget, props].filter(Boolean).join(' ') : row.usage,
  };
}));

function FigmaTable() {
  const [query, setQuery] = useState('');
  const [showVariants, setShowVariants] = useState(false);
  const term = query.trim().toLowerCase();
  const link = term.match(/figma\.com\/design\/([^/]+)\/[^?]*\?.*?node-id=(\d+)(?:-|:|%3a)(\d+)/);
  const id = link ? link[2] + ':' + link[3] : /^\d+[:-]\d+$/.test(term) ? term.replace('-', ':') : undefined;
  const byVariant = id ? variants.some(row => row.nodeId === id && (!link || row.url.toLowerCase().includes('/design/' + link[1] + '/'))) : showVariants;
  const allRows = byVariant ? variants : mappings;
  const rows = allRows.filter(row => {
    if (link && !row.url.toLowerCase().includes('/design/' + link[1] + '/')) return false;
    if (id) return row.nodeId === id || (!byVariant && row.pageId === id);
    const search = [row.name, row.component, row.source, row.storyId, row.usage, row.componentSetKey].join(' ').toLowerCase();
    return term.split(/\s+/).every(word => search.includes(word));
  });
  return (
    <main className="mx-auto max-w-7xl px-6 py-10">
      <h1 className="mb-3 text-3xl font-semibold">Figma ↔ React</h1>
      <p>Откройте узел в Figma или пример в Storybook. Для полей, сегментов и AppButton размеры S, M и L соответствуют small, middle и large.</p>
      <a className="underline" href={figmaMapUrl} target="_blank" rel="noreferrer">Таблица в библиотеке Figma</a>
      <div className="my-5 flex flex-wrap items-end justify-between gap-4">
        <label className="grid w-full max-w-lg gap-1 font-medium">
          Ссылка Figma, ID узла, экспорт или путь
          <Input type="search" value={query} onChange={event => setQuery(event.target.value)} />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={byVariant} disabled={!!id} onChange={event => setShowVariants(event.target.checked)} />
          Варианты ({variants.length})
        </label>
        <span role="status">Найдено {rows.length} из {allRows.length}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] table-fixed text-left text-sm">
          <thead><tr>{['Figma', 'React и исходник', 'Свойства и применение', 'Storybook'].map(title => (
            <th key={title} scope="col" className="bg-fill p-3 font-semibold">{title}</th>
          ))}</tr></thead>
          <tbody>{rows.map(row => {
            const { nodeId, name, url, storyId, component, source, usage } = row;
            const path = 'storyPath' in row ? row.storyPath : '?path=/story/' + storyId;
            return (
            <tr key={storyId + url} className="border-b border-border align-top hover:bg-fill">
              <td className="p-3"><a className="underline" href={url} target="_blank" rel="noreferrer">{name}</a>
                <code className="mt-1 block text-xs text-muted-foreground">{nodeId}</code></td>
              <td className="p-3"><strong>{component}</strong><code className="mt-1 block break-all text-xs">{source}</code></td>
              <td className="p-3">{usage}</td>
              <td className="p-3"><a className="break-words underline" href={'./' + path} target="_top">{storyId}</a></td>
            </tr>
            );
          })}</tbody>
        </table>
      </div>
    </main>
  );
}

export const FigmaMap = { name: 'Figma ↔ React', render: () => <FigmaTable /> };

function GrayControls({ disabled = false }: { disabled?: boolean }) {
  const [comment, setComment] = useState('');
  return (
    <div className="grid items-start gap-3 md:grid-cols-3">
      <div className="flex gap-2">
        <AppButton type="secondary" disabled={disabled}>Добавить</AppButton>
        <IconButton variant="secondary" size="md" disabled={disabled} aria-label="Добавить строку"><Plus /></IconButton>
      </div>
      <Input background="gray" disabled={disabled} aria-label="Имя" placeholder="Имя" />
      <Select disabled={disabled}>
        <SelectTrigger background="gray" aria-label="Проект" className="w-full"><SelectValue placeholder="Проект" /></SelectTrigger>
        <SelectContent><SelectItem value="survey">Опрос</SelectItem></SelectContent>
      </Select>
      <PhoneInput size="middle" background="gray" disabled={disabled} />
      <AutoGrowInput background="gray" multiline disabled={disabled} aria-label="Комментарий" placeholder="Комментарий" value={comment} onChange={setComment} />
      <Input background="white" disabled={disabled} aria-label="Поле с рамкой" placeholder="Поле с рамкой" />
    </div>
  );
}

export const ControlColors = {
  name: 'Цвета кнопок и полей',
  render: () => (
      <main className="mx-auto grid max-w-6xl gap-5 bg-[var(--app-bg)] p-6 text-foreground">
        <h1 className="text-2xl font-semibold">Цвета кнопок и полей</h1>
        <section className="flex flex-wrap gap-3" aria-label="Действия">
          <AppButton type="primary">Сохранить</AppButton>
          <AppButton type="primary" danger>Удалить</AppButton>
          <AppButton type="link">Подробнее</AppButton>
        </section>
        <section className="flex flex-wrap gap-2" aria-label="Статусы">
          <Tag tone="info">В работе</Tag>
          <Tag tone="success">Открыт</Tag>
          <Tag tone="warning">На проверке</Tag>
          <Tag tone="danger">Ошибка</Tag>
        </section>
        <section className="grid gap-3 rounded-2xl bg-card p-5">
          <h2 className="text-lg font-semibold">Поверхности</h2>
          <div className="grid gap-3 rounded-xl bg-[var(--surface-02-default)] p-4">
            <span>Второй уровень внутри карточки</span>
            <div className="rounded-lg bg-[var(--surface-02-pressed)] p-3">Третий уровень внутри второго</div>
          </div>
        </section>
      {[
          ['Страница', 'bg-[var(--app-bg)]'],
        ['Карточка', 'bg-card'],
        ['Диалог', 'bg-popover'],
      ].map(([title, surface]) => (
        <section key={title} className={'grid gap-4 rounded-xl border border-border p-5 ' + surface}>
          <h2 className="text-lg font-semibold">{title}</h2>
          <GrayControls />
          <GrayControls disabled />
        </section>
      ))}
    </main>
  ),
};

const inputSizes = { small: figmaTheme.inputs.sm, middle: figmaTheme.inputs.md, large: figmaTheme.inputs.lg };
const sizes = ([
  ['small', 'S', figmaTheme.controls.sm],
  ['middle', 'M', figmaTheme.controls.md],
  ['large', 'L', figmaTheme.controls.lg],
] as const).map(([size, name, { height, radius, padding, gap }]) =>
  [size, name, height, radius, padding, gap] as const);

function ControlRow({ size, label }: { size: typeof sizes[number][0]; label: string }) {
  const [value, setValue] = useState('');
  return (
    <section className="grid gap-3 border-t border-border py-5" data-row={size}>
      <h2 className="text-lg font-semibold">{label}</h2>
      <div className="grid items-start gap-4 md:grid-cols-3">
        <AppButton type="primary" size={size}>Сохранить</AppButton>
        <Input size={size} aria-label="Имя" placeholder="Имя" />
        <div>
          <label className="sr-only" htmlFor={'phone-' + size}>Телефон</label>
          <PhoneInput size={size} id={'phone-' + size} />
        </div>
        <Select>
          <SelectTrigger aria-label="Проект" size={size} className="w-full"><SelectValue placeholder="Проект" /></SelectTrigger>
          <SelectContent><SelectItem value="survey">Опрос</SelectItem></SelectContent>
        </Select>
        <AutoGrowInput size={size} background="white" multiline aria-label="Комментарий" placeholder="Комментарий" value={value} onChange={setValue} />
        <Tabs size={size} aria-label="Статус" defaultValue="all" options={[{ value: 'all', label: 'Все' }, { value: 'active', label: 'Активные' }]} />
      </div>
      <div className="grid items-start gap-4 md:grid-cols-3">
        <CatalogInput size={size} aria-label="Название" placeholder="Название" />
        <InputNumber size={size} aria-label="Количество" placeholder="Количество" className="w-full" />
        <CatalogSelect size={size} aria-label="Раздел" placeholder="Раздел" options={[{ value: 'form', label: 'Анкета' }]} />
      </div>
    </section>
  );
}

export const ControlSizes = {
  name: 'Размеры кнопок, полей и сегментов',
  render: () => (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="mb-5 text-3xl font-semibold">Размеры кнопок, полей и сегментов</h1>
      {sizes.map(([size, name, height, radius, padding]) => (
        <ControlRow key={size} size={size} label={name + ' · Высота ' + height + ' px, радиус ' + radius + ' px, отступы ' + padding + ' px, у Input ' + inputSizes[size].padding + ' px'} />
      ))}
    </main>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    for (const [size, , height, radius, padding, gap] of sizes) {
      const row = canvasElement.querySelector('[data-row="' + size + '"]')!;
      const boxes = row.querySelectorAll('[data-slot="button"], .sv-field, .app-phone-input, [role="tablist"]');
      await expect(boxes).toHaveLength(9);
      for (const box of boxes) {
        await expect(Math.round(box.getBoundingClientRect().height)).toBe(height);
        await expect(getComputedStyle(box).borderRadius).toBe(radius + 'px');
      }
      for (const element of row.querySelectorAll('[data-slot="button"], .sv-field, .app-phone-input__field, .app-phone-input__mirror, [role="tab"]')) {
        const style = getComputedStyle(element);
        const inset = element.matches('[data-slot="input"], .sv-box, [data-slot="select-trigger"]') ? inputSizes[size].padding : padding;
        await expect([style.paddingLeft, style.paddingRight]).toEqual([inset + 'px', inset + 'px']);
        if (element.matches('button')) await expect(style.columnGap).toBe(gap + 'px');
      }
    }
  },
};
