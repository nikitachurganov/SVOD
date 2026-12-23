import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors,
  type DragEndEvent, type Modifier,
} from '@dnd-kit/core';
import {
  arrayMove, horizontalListSortingStrategy, SortableContext, sortableKeyboardCoordinates,
  useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Check, GripVertical, Pencil, Plus, SlidersHorizontal, X } from 'lucide-react';
import { Drawer } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { IS_CLASSIC } from '../../config/design';
import { removePageReferences } from '../../survey-logic/surveyLogicEditor';
import type { FormPageInstance } from '../../types/form-builder.types';
import { AppPopconfirm } from '../AppConfirm';
import './FormPageNavigation.css';

interface Props {
  pages: FormPageInstance[];
  activeId: string;
  problemPages: ReadonlySet<number>;
  onSelect: (id: string) => void;
  onChange: (pages: FormPageInstance[]) => void;
}

type PageTab = Pick<FormPageInstance, 'id' | 'title' | 'ending'> & {
  fixed?: boolean;
  icon?: ReactNode;
  detail?: string;
};

interface NavigationProps {
  pages: PageTab[];
  activeId: string;
  problemPages?: ReadonlySet<number>;
  onSelect: (id: string) => void;
  onMove?: (from: number, to: number) => void;
  onRemove?: (id: string) => void;
  onRename?: (id: string, title: string) => void;
  addAction?: ReactNode;
}

const horizontal: Modifier = ({ transform, draggingNodeRect: button, containerNodeRect: list }) => {
  // Keep the entire button inside the visible strip, clear of the fixed actions.
  const x = button && list
    ? Math.max(list.left - button.left, Math.min(transform.x, list.right - button.right))
    : 0;
  return { ...transform, x, y: 0 };
};
const vertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });
function revealTab(strip: HTMLElement, button: HTMLElement) {
  const gutter = parseFloat(getComputedStyle(strip).paddingLeft);
  const left = button.offsetLeft - gutter;
  const right = button.offsetLeft + button.offsetWidth + gutter;
  if (left < strip.scrollLeft) strip.scrollLeft = left;
  else if (right > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = right - strip.clientWidth;
}

interface PageButtonProps {
  page: PageTab;
  index: number;
  active: boolean;
  problem: boolean;
  single: boolean;
  inDrawer: boolean;
  onSelect: () => void;
  onRemove?: () => void;
  onRename?: (title: string) => void;
}

function PageButton({ page, index, active, problem, single, inDrawer, onSelect, onRemove, onRename }: PageButtonProps) {
  const title = page.title || (page.ending ? `Завершение · ${index + 1}` : `Страница ${index + 1}`);
  const [draftTitle, setDraftTitle] = useState<string | null>(null);
  const renameButton = useRef<HTMLButtonElement>(null);
  const finishRename = () => {
    setDraftTitle(null);
    requestAnimationFrame(() => renameButton.current?.focus());
  };
  const locked = page.fixed || !onRemove;
  const tab = !IS_CLASSIC && !inDrawer;
  const classicActive = IS_CLASSIC && active && !inDrawer;
  const iconColor = classicActive
    ? 'text-[color:var(--semantic-icon-inverse)]/75 hover:bg-[var(--primitive-text-inverse)]/10 hover:text-[color:var(--semantic-icon-inverse)]'
    : tab && active ? 'text-[color:var(--primitive-icon-primary)]' : 'text-muted-foreground';
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: page.id, disabled: locked ? { draggable: true, droppable: true } : single || draftTitle !== null });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'relative isolate flex shrink-0 items-center rounded-lg text-sm',
        IS_CLASSIC && !inDrawer && 'bg-background',
        inDrawer ? 'h-11 w-full rounded-[var(--control-md-radius)] bg-secondary transition-colors hover:bg-[var(--surface-02-hover)] active:bg-[var(--surface-02-pressed)]' : 'h-[var(--app-control-sm)]',
        IS_CLASSIC && !inDrawer && 'max-w-full',
        isDragging && 'z-10 shadow-lg',
      )}
    >
      {!locked && <IconButton
        ref={setActivatorNodeRef}
        type="button" variant="ghost" disabled={single || draftTitle !== null}
        className={cn(
          'absolute left-[5px] z-10 touch-none cursor-grab active:cursor-grabbing',
          iconColor,
        )}
        {...attributes} {...listeners}
        aria-label={`Переместить «${title}»`}
        title="Перетащите для изменения порядка"
      >
        <GripVertical className="size-4" aria-hidden="true" />
      </IconButton>}
      {draftTitle !== null && onRename ? (
        <form className="flex w-full min-w-0 items-center gap-1 pl-9 pr-1"
          onSubmit={(event) => {
            event.preventDefault();
            const name = draftTitle.trim();
            if (!name) return;
            if (name !== title) onRename(name);
            finishRename();
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              finishRename();
            }
          }}>
          <Input autoFocus size="small" aria-label="Название страницы" value={draftTitle}
            className="min-w-0 flex-1"
            onChange={(event) => setDraftTitle(event.target.value)} />
          <IconButton type="submit" variant="ghost" size="compact" disabled={!draftTitle.trim()} aria-label="Сохранить название">
            <Check aria-hidden="true" />
          </IconButton>
          <IconButton variant="ghost" size="compact" aria-label="Отменить переименование" onClick={finishRename}>
            <X aria-hidden="true" />
          </IconButton>
        </form>
      ) : <>
      <Button
        variant="ghost" size="xs"
        type="button" aria-current={active ? 'page' : undefined}
        className={cn(
          'h-full min-w-0 flex-auto shrink cursor-pointer justify-start text-sm',
          tab ? 'form-page-tabs__button relative border-0 px-[var(--app-control-sm)]' : 'border-solid border-border px-9',
          tab && (active
            ? 'rounded-t-[var(--app-radius-xs)] rounded-b-none bg-[var(--semantic-layers-page)] hover:bg-[var(--semantic-layers-page)] active:bg-[var(--semantic-layers-page)]'
            : 'h-[var(--size-28)] rounded-[var(--radius-xs)]'),
          inDrawer && 'rounded-[inherit] border-0 pr-[var(--size-64)] hover:bg-transparent active:bg-transparent',
          locked && 'px-4',
          inDrawer && !locked && !onRename && 'pr-9',
          classicActive && 'bg-[var(--primitive-background-contrast)] text-[color:var(--primitive-text-inverse)] hover:bg-[var(--primitive-background-contrast-hover)] active:bg-[var(--primitive-background-contrast-pressed)]',
        )}
        title={page.detail || title} onClick={onSelect}
      >
        {page.icon}
        <span className={cn('truncate', !inDrawer && 'max-w-50')}>{title}</span>
        {inDrawer && page.detail && <span className="truncate text-xs text-muted-foreground">{page.detail}</span>}
        {problem && <span aria-label="Есть проблемы с переходами" title="Есть проблемы с переходами" className="text-[var(--app-warning)]">●</span>}
      </Button>
      {inDrawer && onRename && (
        <IconButton ref={renameButton} variant="ghost" className="absolute right-8 z-10 text-muted-foreground"
          aria-label={`Переименовать «${title}»`} title="Переименовать страницу" onClick={() => setDraftTitle(title)}>
          <Pencil aria-hidden="true" />
        </IconButton>
      )}
      {!locked && <AppPopconfirm
        disabled={single}
        placement="bottom"
        title={`Удалить страницу «${title}»?`}
        description="Все поля страницы будут удалены. Это действие нельзя отменить."
        okText="Удалить"
        cancelText="Отменить"
        okButtonProps={{ danger: true }}
        onConfirm={onRemove}
      >
        <IconButton type="button" variant="ghost" disabled={single}
          aria-label={`Удалить «${title}»`} title={single ? 'Нельзя удалить последнюю страницу' : 'Удалить страницу'}
          className={cn(
            'absolute right-[5px] z-10',
            iconColor, !classicActive && 'hover:text-destructive',
          )}>
          <X className="size-4" aria-hidden="true" />
        </IconButton>
      </AppPopconfirm>}
      </>}
    </div>
  );
}

function PageList({ pages, activeId, problemPages, onSelect, onMove, onRename, onRemove, onClose }: NavigationProps & {
  onClose?: () => void;
}) {
  const inDrawer = Boolean(onClose);
  const fadeEdges = !inDrawer && !IS_CLASSIC;
  const viewport = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const droppedIndex = useRef<number | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const activeIndex = pages.findIndex((page) => page.id === activeId);
  useLayoutEffect(() => {
    if (droppedIndex.current !== null) return;
    const strip = list.current;
    const button = strip?.children[activeIndex];
    if (!strip || !(button instanceof HTMLElement)) return;
    if (inDrawer || IS_CLASSIC) {
      button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } else {
      revealTab(strip, button);
    }
  }, [activeId, activeIndex, inDrawer]);

  useLayoutEffect(() => {
    const strip = list.current;
    if (!strip || droppedIndex.current === null) return;
    const button = strip.children[droppedIndex.current];
    droppedIndex.current = null;
    if (button instanceof HTMLElement) revealTab(strip, button);
  }, [pages]);

  useLayoutEffect(() => {
    const strip = list.current;
    const frame = viewport.current;
    if (!strip || !frame) return;

    const syncEdges = () => {
      const overflow = strip.scrollWidth - strip.clientWidth;
      frame.toggleAttribute('data-overflow-left', strip.scrollLeft > 1);
      frame.toggleAttribute('data-overflow-right', overflow - strip.scrollLeft > 1);
    };

    syncEdges();
    strip.addEventListener('scroll', syncEdges, { passive: true });
    const observer = new ResizeObserver(syncEdges);
    observer.observe(strip);
    for (const tab of strip.children) observer.observe(tab);
    return () => {
      strip.removeEventListener('scroll', syncEdges);
      observer.disconnect();
    };
  }, [pages, fadeEdges]);

  function reorder({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const from = pages.findIndex((page) => page.id === active.id);
    const to = pages.findIndex((page) => page.id === over.id);
    if (!onMove || from < 0 || to < 0 || pages[from].fixed || pages[to].fixed) return;
    if (!inDrawer) droppedIndex.current = to;
    onMove(from, to);
  }

  const strip = (
    <div ref={list} className={cn('relative flex min-w-0', inDrawer ? 'flex-col' : 'flex-1 overflow-x-auto [scrollbar-width:none]',
      fadeEdges ? 'form-page-tabs__list [&_button:focus-visible]:-outline-offset-2' : 'gap-2')}>
      {pages.map((page, index) => (
        <PageButton key={page.id} page={page} index={index} active={page.id === activeId}
          problem={problemPages?.has(index) ?? false} single={pages.length === 1} inDrawer={inDrawer}
          onSelect={() => { onSelect(page.id); onClose?.(); }}
          onRemove={onRemove && (() => onRemove(page.id))}
          onRename={onRename && ((title) => onRename(page.id, title))}
        />
      ))}
    </div>
  );

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={reorder}
      modifiers={[inDrawer ? vertical : horizontal]}>
      <SortableContext items={pages} strategy={inDrawer ? verticalListSortingStrategy : horizontalListSortingStrategy}>
        {fadeEdges ? <div ref={viewport} className="form-page-tabs__viewport">{strip}</div> : strip}
      </SortableContext>
    </DndContext>
  );
}

export function FormPageNavigation(props: Props) {
  const { pages, activeId, onSelect, onChange } = props;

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
    <PageNavigation
      {...props}
      onMove={(from, to) => onChange(arrayMove(pages, from, to))}
      onRemove={removePage}
      onRename={(id, title) => onChange(pages.map((item) => item.id === id ? { ...item, title } : item))}
      addAction={
        <IconButton type="button" size={IS_CLASSIC ? 'sm' : 'compact'} variant={IS_CLASSIC ? 'secondary' : 'ghost'} aria-label="Добавить страницу"
          title="Добавить страницу" onClick={addPage}>
          <Plus aria-hidden="true" />
        </IconButton>
      }
    />
  );
}

export function PageNavigation(props: NavigationProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className={cn('sv-ui flex min-w-0 shrink-0 items-center',
      IS_CLASSIC ? 'gap-2 px-3 md:px-5' : 'form-page-tabs')}>
      <PageList {...props} />
      <IconButton type="button" size={IS_CLASSIC ? 'sm' : 'compact'} variant={IS_CLASSIC ? 'outline' : 'ghost'} aria-label="Настройки страниц"
        title="Настройки страниц" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <SlidersHorizontal aria-hidden="true" />
      </IconButton>
      {props.addAction}
      <Drawer open={open} title="Настройки страниц" onClose={() => setOpen(false)}>
        <PageList {...props} onClose={() => setOpen(false)} />
      </Drawer>
    </div>
  );
}
