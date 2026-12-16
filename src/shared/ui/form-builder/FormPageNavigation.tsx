import { useLayoutEffect, useRef, useState } from 'react';
import {
  closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors,
  type DragEndEvent, type Modifier,
} from '@dnd-kit/core';
import {
  arrayMove, horizontalListSortingStrategy, SortableContext, sortableKeyboardCoordinates,
  useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowLeftRight, GripVertical, Plus, X } from 'lucide-react';
import { Drawer } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { cn } from '@/lib/utils';
import { IS_CLASSIC } from '../../config/design';
import { removePageReferences } from '../../survey-logic/surveyLogicEditor';
import type { FormPageInstance } from '../../types/form-builder.types';
import { AppPopconfirm } from '../AppConfirm';

interface Props {
  pages: FormPageInstance[];
  activeId: string;
  problemPages: ReadonlySet<number>;
  onSelect: (id: string) => void;
  onChange: (pages: FormPageInstance[]) => void;
}

const horizontal: Modifier = ({ transform, draggingNodeRect: button, containerNodeRect: list }) => {
  // Keep the entire button inside the visible strip, clear of the fixed actions.
  const x = button && list
    ? Math.max(list.left - button.left, Math.min(transform.x, list.right - button.right))
    : 0;
  return { ...transform, x, y: 0 };
};
const vertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

interface PageButtonProps {
  page: FormPageInstance;
  index: number;
  active: boolean;
  problem: boolean;
  single: boolean;
  inDrawer: boolean;
  onSelect: () => void;
  onRemove: () => void;
}

function PageButton({ page, index, active, problem, single, inDrawer, onSelect, onRemove }: PageButtonProps) {
  const title = page.ending ? `Завершение · ${index + 1}` : page.title || `Страница ${index + 1}`;
  const highlighted = active && !inDrawer;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: page.id, disabled: single });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'relative isolate flex shrink-0 items-center rounded-lg bg-background text-sm',
        inDrawer ? 'h-11 w-full' : 'h-9 max-w-full',
        isDragging && 'z-10 shadow-lg',
      )}
    >
      <IconButton
        ref={setActivatorNodeRef}
        type="button" variant="text" disabled={single}
        className={cn(
          'absolute left-[5px] z-10 touch-none cursor-grab active:cursor-grabbing',
          highlighted ? 'text-white/75 hover:bg-white/10 hover:text-white' : 'text-muted-foreground',
        )}
        {...attributes} {...listeners}
        aria-label={`Переместить «${title}»`}
        title="Перетащите для изменения порядка"
      >
        <GripVertical className="size-4" aria-hidden="true" />
      </IconButton>
      <Button
        variant="ghost" size="xs"
        type="button" aria-current={active ? 'page' : undefined}
        className={cn(
          'h-full min-w-0 flex-auto shrink cursor-pointer justify-start px-9 text-sm',
          inDrawer || IS_CLASSIC ? 'border-solid border-border' : 'border-0',
          inDrawer && 'dark:hover:bg-[var(--core-black-hover)] dark:active:bg-[var(--core-black-default)]',
          highlighted && 'bg-[var(--core-black-default)] text-white hover:bg-[var(--core-black-hover)] hover:text-white active:bg-[var(--core-black-pressed)] dark:hover:bg-[var(--core-black-hover)]',
          highlighted && !IS_CLASSIC && 'dark:bg-[var(--control-gray-hover)] dark:hover:bg-[var(--control-gray-pressed)]',
        )}
        title={title} onClick={onSelect}
      >
        <span className={cn('truncate', !inDrawer && 'max-w-50')}>{title}</span>
        {problem && <span aria-label="Есть проблемы с переходами" title="Есть проблемы с переходами" className="text-[var(--app-warning)]">●</span>}
      </Button>
      <AppPopconfirm
        disabled={single}
        placement="bottom"
        title={`Удалить страницу «${title}»?`}
        description="Все поля страницы будут удалены. Это действие нельзя отменить."
        okText="Удалить"
        cancelText="Отменить"
        okButtonProps={{ danger: true }}
        onConfirm={onRemove}
      >
        <IconButton type="button" variant="text" disabled={single}
          aria-label={`Удалить «${title}»`} title={single ? 'Нельзя удалить последнюю страницу' : 'Удалить страницу'}
          className={cn(
            'absolute right-[5px] z-10',
            highlighted ? 'text-white/75 hover:bg-white/10 hover:text-[var(--core-red-extra)]' : 'text-muted-foreground hover:text-destructive',
          )}>
          <X className="size-4" aria-hidden="true" />
        </IconButton>
      </AppPopconfirm>
    </div>
  );
}

function PageList({ pages, activeId, problemPages, onSelect, onChange, onRemove, onClose }: Props & {
  onRemove: (id: string) => void;
  onClose?: () => void;
}) {
  const inDrawer = Boolean(onClose);
  const list = useRef<HTMLDivElement>(null);
  const droppedIndex = useRef<number | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const activeIndex = pages.findIndex((page) => page.id === activeId);
  useLayoutEffect(() => {
    if (droppedIndex.current !== null) return;
    list.current?.children[activeIndex]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeId, activeIndex]);

  useLayoutEffect(() => {
    const strip = list.current;
    if (!strip || droppedIndex.current === null) return;
    const button = strip.children[droppedIndex.current] as HTMLElement;
    droppedIndex.current = null;
    // Measure the final layout, ignoring the sortable item's temporary transform.
    const right = button.offsetLeft + button.offsetWidth;
    if (button.offsetLeft < strip.scrollLeft) strip.scrollLeft = button.offsetLeft;
    else if (right > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = right - strip.clientWidth;
  }, [pages]);

  function reorder({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = pages.findIndex((page) => page.id === active.id);
    const to = pages.findIndex((page) => page.id === over.id);
    if (from < 0 || to < 0) return;
    if (!inDrawer) droppedIndex.current = to;
    onChange(arrayMove(pages, from, to));
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={reorder}
      modifiers={[inDrawer ? vertical : horizontal]}>
      <SortableContext items={pages} strategy={inDrawer ? verticalListSortingStrategy : horizontalListSortingStrategy}>
        <div ref={list} className={cn('relative flex min-w-0 gap-2', inDrawer ? 'flex-col' : 'flex-1 overflow-x-auto [scrollbar-width:none]')}>
          {pages.map((page, index) => (
            <PageButton key={page.id} page={page} index={index} active={page.id === activeId}
              problem={problemPages.has(index)} single={pages.length === 1} inDrawer={inDrawer}
              onSelect={() => { onSelect(page.id); onClose?.(); }}
              onRemove={() => onRemove(page.id)}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

export function FormPageNavigation(props: Props) {
  const { pages, activeId, onSelect, onChange } = props;
  const [open, setOpen] = useState(false);

  function addPage() {
    // Keep trailing endings available as forward targets for the new page.
    let at = pages.length;
    while (at > 0 && pages[at - 1].ending) at--;
    const titles = new Set(pages.map((page) => page.title));
    let number = at + 1;
    while (titles.has(`Страница ${number}`)) number++;
    const page = { id: crypto.randomUUID(), title: `Страница ${number}`, fields: [] };
    onChange([...pages.slice(0, at), page, ...pages.slice(at)]);
    onSelect(page.id);
  }

  function removePage(id: string) {
    const index = pages.findIndex((page) => page.id === id);
    if (index < 0 || pages.length <= 1) return;
    const next = removePageReferences(pages.filter((page) => page.id !== id), id);
    onChange(next);
    if (id === activeId) onSelect(next[Math.max(0, index - 1)].id);
  }

  return (
    <div className={cn('sv-ui flex min-w-0 shrink-0 items-center gap-2', IS_CLASSIC && 'px-3 md:px-5')}>
      <PageList {...props} onRemove={removePage} />
      <IconButton type="button" size="sm" variant="outline" aria-label="Список страниц"
        title="Список страниц" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <ArrowLeftRight aria-hidden="true" />
      </IconButton>
      <IconButton type="button" size="sm" variant="filled" aria-label="Добавить страницу"
        title="Добавить страницу" onClick={addPage}>
        <Plus aria-hidden="true" />
      </IconButton>
      <Drawer open={open} title="Страницы" destroyOnHidden onClose={() => setOpen(false)}>
        <PageList {...props} onRemove={removePage} onClose={() => setOpen(false)} />
      </Drawer>
    </div>
  );
}
