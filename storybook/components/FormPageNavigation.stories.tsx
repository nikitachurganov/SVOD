import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test';
import { FormPageNavigation } from '@/shared/ui/form-builder/FormPageNavigation';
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
    <div className="form-editor-layout flex min-w-0 flex-col gap-3 rounded-2xl bg-background p-4">
      <FormPageNavigation pages={pages} activeId={activeId} onSelect={setActiveId}
        onChange={setPages} problemPages={new Set()} />
      <div className="form-builder-canvas h-40 rounded-2xl bg-[var(--app-surface-dim)] p-5">
        <div className="rounded-xl bg-background p-4 text-foreground">{pages.find(page => page.id === activeId)?.title}</div>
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
    const activeFill = getComputedStyle(welcome).backgroundColor;
    const rect = contacts.getBoundingClientRect();
    const surface = contacts.parentElement!.getBoundingClientRect();
    await expect(rect.width).toBeCloseTo(surface.width);
    await expect(rect.height).toBeCloseTo(surface.height);
    await expect(getComputedStyle(contacts).cursor).toBe('pointer');
    await expect(getComputedStyle(contacts).borderWidth).toBe('0px');
    await expect(getComputedStyle(welcome).borderWidth).toBe('0px');
    await expect(getComputedStyle(contacts).backgroundColor).not.toBe(activeFill);
    await userEvent.click(contacts);
    await expect(contacts).toHaveAttribute('aria-current', 'page');
    await waitFor(() => expect(getComputedStyle(contacts).backgroundColor).toBe(activeFill));
    await expect(canvas.queryByRole('textbox')).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Список страниц' }));
    const drawer = within(await within(canvasElement.ownerDocument.body).findByRole('dialog'));
    const current = drawer.getByRole('button', { name: 'Контакты' });
    const other = drawer.getByRole('button', { name: 'Приветствие' });
    await expect(current).toHaveAttribute('aria-current', 'page');
    await expect(getComputedStyle(current).backgroundColor).toBe(getComputedStyle(other).backgroundColor);
    await expect(getComputedStyle(current).color).toBe(getComputedStyle(other).color);
    await userEvent.click(other);
    await expect(welcome).toHaveAttribute('aria-current', 'page');
  },
};

export const Overflow: Story = { name: 'Много страниц', args: { count: 16 } };

export const RemovePage: Story = {
  name: 'Подтверждение удаления страницы',
  args: { count: 2 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const remove = { name: 'Удалить «Приветствие»' };
    await userEvent.click(canvas.getByRole('button', remove));
    const question = await body.findByText('Удалить страницу «Приветствие»?');
    await expect(question.closest('[data-slot="popover-content"]')).toBeInTheDocument();
    await userEvent.click(body.getByRole('button', { name: 'Отменить' }));
    await waitFor(() => expect(question).not.toBeInTheDocument());
    await expect(canvas.getByRole('button', remove)).toBeEnabled();

    await userEvent.click(canvas.getByRole('button', { name: 'Список страниц' }));
    const drawer = within(await body.findByRole('dialog'));
    await userEvent.click(drawer.getByRole('button', remove));
    await userEvent.click(await body.findByRole('button', { name: 'Удалить' }));
    await expect(drawer.queryByRole('button', remove)).toBeNull();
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
