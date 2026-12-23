import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test';
import { FormPageNavigation } from '@/shared/ui/form-builder/FormPageNavigation';
import { CANVAS_BACKGROUND, canvasCardStyle } from '@/shared/ui/form-builder/canvasStyle';
import type { FormPageInstance } from '@/shared/types/form-builder.types';
import { figmaDesignsFor } from '../figma';
import '@/research-platform.css';

function Example({ count }: { count: number }) {
  const [pages, setPages] = useState<FormPageInstance[]>(() =>
    Array.from({ length: count }, (_, index) => ({
      id: String(index),
      title: ['Приветствие', 'Контакты', 'Оценка сервиса'][index] ?? `Страница ${index + 1}`,
      fields: [],
    })),
  );
  const [activeId, setActiveId] = useState(pages[0].id);
  return (
    <div className="form-editor-layout flex min-w-0 flex-col rounded-2xl bg-background p-4">
      <FormPageNavigation pages={pages} activeId={activeId} onSelect={setActiveId}
        onChange={setPages} problemPages={new Set()} />
      <div className="form-builder-canvas h-40 p-5" style={{ backgroundColor: CANVAS_BACKGROUND }}>
        <div className="p-4 text-foreground" style={canvasCardStyle}>{pages.find(page => page.id === activeId)?.title}</div>
      </div>
    </div>
  );
}

const meta = {
  title: 'Form/FormPageNavigation',
  id: 'form-formpagenavigation',
  tags: ['autodocs'],
  args: { count: 3 },
  argTypes: { count: { name: 'Количество страниц', control: { type: 'range', min: 1, max: 30 } } },
  parameters: {
    design: figmaDesignsFor('form-formpagenavigation--default'),
    sourceFiles: ['src/shared/ui/form-builder/FormPageNavigation.tsx'],
  },
  render: ({ count }) => <Example key={count} count={count} />,
} satisfies Meta<{ count: number }>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: 'Страницы конструктора',
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const contacts = canvas.getByRole('button', { name: 'Контакты' });
    const welcome = canvas.getByRole('button', { name: 'Приветствие' });
    const strip = canvasElement.querySelector<HTMLElement>('.form-page-tabs')!;
    const workspace = canvasElement.querySelector<HTMLElement>('.form-builder-canvas')!;
    const listButton = canvas.getByRole('button', { name: 'Настройки страниц' });
    await expect(listButton.getBoundingClientRect().height).toBe(28);
    await expect(canvas.getByRole('button', { name: 'Добавить страницу' }).getBoundingClientRect().height).toBe(28);
    await expect(canvas.getByRole('button', { name: 'Переместить «Контакты»' })).toBeVisible();
    // Applying the Storybook theme can start a color transition on first render.
    await Promise.all(welcome.getAnimations().map(animation => animation.finished));
    const activeFill = getComputedStyle(workspace).backgroundColor;
    await expect(strip.getBoundingClientRect().bottom).toBeCloseTo(workspace.getBoundingClientRect().top);
    await expect(getComputedStyle(welcome, '::after').backgroundColor).toBe(activeFill);
    await expect(getComputedStyle(welcome).borderBottomLeftRadius).toBe('0px');
    const rect = contacts.getBoundingClientRect();
    const surface = contacts.parentElement!.getBoundingClientRect();
    await expect(rect.width).toBeCloseTo(surface.width);
    await expect(rect.height).toBeLessThan(surface.height);
    await expect(getComputedStyle(contacts).cursor).toBe('pointer');
    await expect(getComputedStyle(contacts).borderWidth).toBe('0px');
    await expect(getComputedStyle(welcome).borderWidth).toBe('0px');
    await expect(getComputedStyle(contacts).backgroundColor).not.toBe(activeFill);
    await userEvent.click(contacts);
    await expect(contacts).toHaveAttribute('aria-current', 'page');
    await expect(welcome).not.toHaveAttribute('aria-current');
    await expect(getComputedStyle(welcome, '::after').content).toBe('none');
    await waitFor(() => expect(getComputedStyle(contacts).backgroundColor).toBe(activeFill));
    await expect(canvas.queryByRole('textbox')).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Настройки страниц' }));
    const drawer = within(await within(canvasElement.ownerDocument.body).findByRole('dialog'));
    const current = drawer.getByRole('button', { name: 'Контакты' });
    const other = drawer.getByRole('button', { name: 'Приветствие' });
    await expect(current).toHaveAttribute('aria-current', 'page');
    await expect(getComputedStyle(current).backgroundColor).toBe(getComputedStyle(other).backgroundColor);
    await expect(getComputedStyle(current).color).toBe(getComputedStyle(other).color);
    await userEvent.click(other);
    await expect(welcome).toHaveAttribute('aria-current', 'page');
    await userEvent.click(listButton);
    const settings = within(await within(canvasElement.ownerDocument.body).findByRole('dialog'));
    await userEvent.click(settings.getByRole('button', { name: 'Переименовать «Контакты»' }));
    const title = settings.getByRole('textbox', { name: 'Название страницы' });
    await userEvent.clear(title);
    await userEvent.type(title, 'Обратная связь{Enter}');
    await userEvent.click(settings.getByRole('button', { name: 'Обратная связь' }));
    await expect(canvas.getByRole('button', { name: 'Обратная связь' })).toHaveAttribute('aria-current', 'page');
  },
};

export const Overflow: Story = {
  name: 'Много страниц',
  args: { count: 16 },
  play: async ({ canvasElement }) => {
    await canvasElement.ownerDocument.fonts.ready;
    const list = canvasElement.querySelector<HTMLElement>('.form-page-tabs__list')!;
    const viewport = list.parentElement!;
    const active = within(list).getByRole('button', { name: 'Приветствие' });
    const next = within(list).getByRole('button', { name: 'Контакты' });
    const left = active.getBoundingClientRect().left;
    const nextLeft = next.getBoundingClientRect().left;
    try {
      await expect(viewport).not.toHaveAttribute('data-overflow-left');
      await expect(viewport).toHaveAttribute('data-overflow-right');
      list.scrollLeft = (list.scrollWidth - list.clientWidth) / 2;
      await waitFor(() => {
        expect(viewport).toHaveAttribute('data-overflow-left');
        expect(viewport).toHaveAttribute('data-overflow-right');
      });
      list.scrollLeft = list.scrollWidth;
      await waitFor(() => {
        if (viewport.hasAttribute('data-overflow-right')) list.scrollLeft = list.scrollWidth;
        expect(viewport).toHaveAttribute('data-overflow-left');
        expect(viewport).not.toHaveAttribute('data-overflow-right');
        expect(list.scrollLeft).toBeGreaterThan(0);
        expect(Math.abs(active.getBoundingClientRect().left - (left - list.scrollLeft))).toBeLessThan(1);
        expect(next.getBoundingClientRect().left).toBeLessThan(nextLeft);
      });
      const selectFromList = async (name: string) => {
        await userEvent.click(within(canvasElement).getByRole('button', { name: 'Настройки страниц' }));
        const body = within(canvasElement.ownerDocument.body);
        const dialog = await body.findByRole('dialog');
        await userEvent.click(within(dialog).getByRole('button', { name }));
        await waitFor(() => expect(body.queryByRole('dialog')).toBeNull());
      };
      const tabOrder = () => Array.from(list.querySelectorAll('.form-page-tabs__button'), tab => tab.textContent);
      const before = tabOrder();
      await selectFromList('Страница 12');
      const laterTab = within(list).getByRole('button', { name: 'Страница 12' });
      await expect(laterTab).toHaveAttribute('aria-current', 'page');
      await expect(tabOrder()).toEqual(before);
      await selectFromList('Приветствие');
    } finally {
      list.scrollLeft = 0;
    }
  },
};

export const RemovePage: Story = {
  name: 'Подтверждение удаления страницы',
  args: { count: 2 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const remove = { name: 'Удалить «Контакты»' };
    await userEvent.click(canvas.getByRole('button', remove));
    const question = await body.findByText('Удалить страницу «Контакты»?');
    await expect(question.closest('[data-slot="popover-content"]')).toBeInTheDocument();
    await userEvent.click(body.getByRole('button', { name: 'Отменить' }));
    await waitFor(() => expect(question).not.toBeInTheDocument());
    await expect(canvas.getByRole('button', remove)).toBeEnabled();
    await expect(canvas.getByRole('button', { name: 'Приветствие' })).toHaveAttribute('aria-current', 'page');

    await userEvent.click(canvas.getByRole('button', { name: 'Настройки страниц' }));
    const drawer = within(await body.findByRole('dialog'));
    const removeWelcome = { name: 'Удалить «Приветствие»' };
    await userEvent.click(drawer.getByRole('button', removeWelcome));
    await userEvent.click(await body.findByRole('button', { name: 'Удалить' }));
    await expect(drawer.queryByRole('button', removeWelcome)).toBeNull();
    await expect(drawer.getByRole('button', { name: 'Удалить «Контакты»' })).toBeDisabled();
    await userEvent.click(drawer.getByRole('button', { name: 'Закрыть' }));
    await expect(canvas.getByRole('button', { name: 'Контакты' })).toHaveAttribute('aria-current', 'page');
  },
};

export const DragBounds: Story = {
  name: 'Перетаскивание до краёв панели',
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const handle = canvas.getByRole('button', { name: 'Переместить «Приветствие»' });
    const button = handle.parentElement!;
    const strip = button.parentElement!;
    const { left, top } = handle.getBoundingClientRect();
    const pointer = { isPrimary: true, button: 0, pointerId: 1, clientY: top + 8 };
    await fireEvent.pointerDown(handle, { ...pointer, clientX: left + 8 });
    try {
      await fireEvent.pointerMove(handle, { ...pointer, clientX: left + 16 });
      for (const edge of ['right', 'left'] as const) {
        const limit = strip.getBoundingClientRect()[edge];
        await fireEvent.pointerMove(handle, { ...pointer, clientX: limit + (edge === 'right' ? 100 : -100) });
        await waitFor(() => expect(Math.abs(button.getBoundingClientRect()[edge] - limit)).toBeLessThan(1));
      }
    } finally {
      await fireEvent.pointerCancel(handle, pointer);
    }
  },
};

export const Single: Story = {
  name: 'Одна страница',
  args: { count: 1 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Удалить «Приветствие»' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Переместить «Приветствие»' })).toBeDisabled();
  },
};
