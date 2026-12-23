import { useState, type ReactNode } from 'react';
import {
  type LucideIcon,
  AlignLeft,
  Type,
  CircleDot,
  ListChecks,
  ToggleRight,
  Star,
  FolderOpen,
  ImagePlus,
  Plus,
  Monitor,
  Smartphone,
  Settings2,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Drawer as SettingsDrawer } from '@/components/ui/drawer';
import { AppAlert } from '@/shared/ui/AppAlert';
import { AppModal } from '@/shared/ui/AppModal';
import { AppTooltip } from '@/shared/ui/AppTooltip';
import { Button } from '@/components/ui/button';
import { Checkbox, Slider } from '@/components/ui/fields/choices';
import { Drawer } from '@/components/ui/drawer';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  pointerWithin,
  rectIntersection,
  type CollisionDetection,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { ToolPanel, type FieldTypeItem } from '@/shared/ui/ToolPanel';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { FieldMoveControls } from '@/shared/ui/form-builder/FieldMoveControls';
import { FieldTextInputs } from '@/shared/ui/form-builder/FieldTextInputs';
import { canvasCardStyle, CANVAS_CARD_BORDER } from '@/shared/ui/form-builder/canvasStyle';
import { PageNavigation } from '@/shared/ui/form-builder/FormPageNavigation';
import { IconButton } from '@/components/ui/icon-button';
import { Menu, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { DragHandle } from '@/shared/ui/form-builder/DragHandle';
import { CanvasDragPreview, CanvasFieldOverlay } from '@/shared/ui/form-builder/DroppedFieldCard';
import { DROP_SLOT_STYLE, PANEL_DROP_PLACEHOLDER_HEIGHT } from '@/shared/ui/form-builder/panelDropTarget';
import type { FormFieldInstance } from '@/shared/types/form-builder.types';
import api from '@/shared/lib/api';
import {
  devices,
  fieldTypes,
  material,
  message,
  modes,
  names,
  question,
  questions,
  resolveAsset,
  type Asset,
  type Draft,
  type Material,
  type Question,
  type Step,
  type Study,
} from './model';

const modeHints: Record<Material['end']['mode'], string> = {
  first_click: 'Первый клик или касание по изображению завершает просмотр.',
  timer: 'Изображение исчезает автоматически, когда истекает время показа.',
  manual: 'Участник сам решает, когда завершить просмотр и перейти дальше.',
};

function SettingTag({ children, hint }: { children: string; hint: string }) {
  return (
    <AppTooltip title={hint} onClickOpen>
      <Badge variant="secondary" tabIndex={0} className="cursor-help hover:bg-fill-hover">
        {children}
      </Badge>
    </AppTooltip>
  );
}

const canvasId = 'screen:canvas';
const dropSlotPrefix = 'screen:slot:';
const blocksFor = (step: Step) => step.type === 'material'
  ? [...(step.beforeFields ?? []), null, ...(step.fields ?? [])]
  : step.fields;

function withBlockOrder(step: Step, blocks: (Question | null)[]): Step {
  const questionsOnly = (items: (Question | null)[]) => items.filter((item) => item !== null);
  if (step.type === 'questions') return { ...step, fields: questionsOnly(blocks) };
  const position = blocks.indexOf(null);
  return {
    ...step,
    beforeFields: questionsOnly(blocks.slice(0, position)),
    fields: questionsOnly(blocks.slice(position + 1)),
  };
}

const detectCollision: CollisionDetection = (args) => {
  const sorting = args.active.data.current?.source === 'screen-block';
  const targets = args.droppableContainers.filter((item) => item.data.current?.source === 'screen-block');
  if (sorting) {
    const siblings = { ...args, droppableContainers: targets };
    return args.pointerCoordinates ? pointerWithin(siblings) : closestCenter(siblings);
  }
  const slots = pointerWithin({
    ...args,
    droppableContainers: args.droppableContainers.filter((item) => String(item.id).startsWith(dropSlotPrefix)),
  });
  if (slots.length) return slots;
  const canvas = args.droppableContainers.filter((item) => item.id === canvasId);
  if (!pointerWithin({ ...args, droppableContainers: canvas }).length) return [];
  const key = args.active.data.current?.fieldKey;
  const cards = typeof key === 'string' && key in fieldTypes
    ? rectIntersection({ ...args, droppableContainers: targets })
    : [];
  return cards.length ? cards : [{ id: canvasId }];
};

function ScreenDropSlot({ target }: { target: string }) {
  const { setNodeRef } = useDroppable({ id: dropSlotPrefix + target });
  return <div ref={setNodeRef} aria-hidden data-screen-drop-slot
    style={{ ...DROP_SLOT_STYLE, height: PANEL_DROP_PLACEHOLDER_HEIGHT, flexShrink: 0 }} />;
}

function ScreenCanvas({ children }: { children: ReactNode }) {
  const { setNodeRef } = useDroppable({ id: canvasId });
  return <div ref={setNodeRef} className="sc sc-canvas form-builder-canvas">{children}</div>;
}

function SortableScreenBlock({ id, label, disabled, showSlot, children }: {
  id: string;
  label: string;
  disabled: boolean;
  showSlot: boolean;
  children: ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id, disabled: { draggable: disabled }, data: { source: 'screen-block', label },
  });
  return (
    <>
      <div ref={setNodeRef} className="sc-sortable-block" style={{
        transform: CSS.Transform.toString(transform),
        transition,
        ...(isDragging ? DROP_SLOT_STYLE : undefined),
      }}>
        <div style={{ visibility: isDragging ? 'hidden' : undefined }}>
          {!disabled && (
            <div className="sc-block-grip">
              <DragHandle activatorRef={setActivatorNodeRef}
                dragProps={{ ...attributes, ...listeners, 'aria-label': 'Переместить блок «' + label + '»' }} />
            </div>
          )}
          {children}
        </div>
      </div>
      {showSlot && <ScreenDropSlot target={id} />}
    </>
  );
}

function FieldEditor({
  f,
  disabled,
  change,
  remove,
  canMoveUp,
  canMoveDown,
  move,
}: {
  f: Question;
  disabled: boolean;
  change: (value: Question) => void;
  remove: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  move: (offset: number) => void;
}) {
  const set = (p: Partial<Question>) => change({ ...f, ...p });
  const options = ['radio', 'checkbox'].includes(f.type);
  return (
    <section className="sc-card sc-survey-block sc-field sc-stack" aria-label="Вопрос">
      <div className="sc-line">
        <select
          aria-label="Тип вопроса"
          value={f.type}
          onChange={(e) => {
            const type = e.target.value as Question['type'];
            change({
              ...question(
                f.label,
                type,
                ['radio', 'checkbox'].includes(type) ? ['Вариант 1', 'Вариант 2'] : [],
              ),
              id: f.id,
              required: f.required,
            });
          }}
        >
          {Object.entries(fieldTypes).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
        <Checkbox
          disabled={disabled}
          checked={f.required}
          onChange={(e) => set({ required: e.target.checked })}
        >
          Обязательный
        </Checkbox>
      </div>
      <input
        id={'screen-question-' + f.id}
        value={f.label}
        placeholder="Текст вопроса"
        aria-label="Текст вопроса"
        maxLength={2000}
        onChange={(e) => set({ label: e.target.value })}
      />
      {options && (
        <div className="sc-stack">
          {f.options.map((o, i) => (
            <div className="sc-line" key={o.id}>
              <input
                aria-label={'Вариант ' + (i + 1)}
                value={o.label}
                onChange={(e) =>
                  set({
                    options: f.options.map((x) => (x.id === o.id ? { ...o, label: e.target.value } : x)),
                  })
                }
              />
              <Button
                aria-label="Удалить вариант"
                variant="ghost"
                size="icon-sm"
                onClick={() => set({ options: f.options.filter((x) => x.id !== o.id) })}
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button
            variant="outline"
            onClick={() => set({ options: [...f.options, { id: crypto.randomUUID(), label: '' }] })}
          >
            Добавить вариант
          </Button>
        </div>
      )}
      {(f.type === 'longText' || f.type === 'shortText') && (
        <>
          <label>
            Оценка ответа
            <select
              value={f.metric ?? ''}
              onChange={(e) => set({ metric: e.target.value as Question['metric'] })}
            >
              <option value="">Без оценки</option>
              <option value="accuracy">Точность понимания</option>
              <option value="recall">Упоминания продукта, бренда и выгоды</option>
            </select>
          </label>
          {f.metric && (
            <label>
              Критерии для ИИ
              <textarea
                value={f.criteria ?? ''}
                maxLength={2000}
                placeholder={
                  f.metric === 'accuracy'
                    ? 'Какие признаки должен содержать точный ответ?'
                    : 'Укажите продукт, название бренда и ключевую выгоду'
                }
                onChange={(e) => set({ criteria: e.target.value })}
              />
              <small>Участники не видят эти критерии.</small>
            </label>
          )}
        </>
      )}
      <footer className="sc-line sc-step-actions">
        <FieldMoveControls
          canMoveUp={canMoveUp}
          canMoveDown={canMoveDown}
          onMoveUp={() => move(-1)}
          onMoveDown={() => move(1)}
        />
        <IconButton
          variant="ghost"
          size="sm"
          aria-label="Удалить вопрос"
          className="text-[color:var(--app-error)]"
          onClick={remove}
        >
          <Trash2 aria-hidden />
        </IconButton>
      </footer>
    </section>
  );
}

type BuilderProps = {
  study: Study;
  onChange: (s: Study) => void;
  upload: (value: boolean) => void;
  busy: boolean;
  readOnly?: boolean;
};

const icons: Record<Question['type'], LucideIcon> = {
  shortText: Type,
  longText: AlignLeft,
  radio: CircleDot,
  checkbox: ListChecks,
  yesNo: ToggleRight,
  rating: Star,
};
const tools: FieldTypeItem[] = [
  { key: 'material', label: 'Материал', category: 'Шаги', iconName: ImagePlus },
  {
    key: 'questions',
    label: 'Блок вопросов',
    category: 'Шаги',
    iconName: FolderOpen,
  },
  ...Object.entries(fieldTypes).map(([key, label]) => ({
    key,
    label,
    category: 'Вопросы',
    iconName: icons[key as Question['type']],
  })),
];

const welcomeId = 'page:welcome';

export function ScreenBuilder(props: BuilderProps) {
  const { study, busy, onChange, readOnly } = props;
  const d = study.draft;
  const set = (p: Partial<Draft>) => onChange({ ...study, draft: { ...d, ...p } });
  const mobile = useMediaQuery('(max-width: 1055px)');
  const [open, setOpen] = useState(false);
  const [selected, select] = useState(welcomeId);
  const [drag, setDrag] = useState<{ label: string; field?: FormFieldInstance } | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [warning, warn] = useState('');
  const active = d.steps.find((s) => s.id === selected);
  const activePage = active?.id ?? welcomeId;
  const editable = !busy && !readOnly;
  const pages = [
    { id: welcomeId, title: 'Приветственная', fixed: true },
    ...d.steps.map((step, index) => ({
      id: step.id,
      title: 'Страница ' + (index + 2),
      detail:
        step.type === 'material'
          ? step.instruction || 'Изображение'
          : step.fields[0]?.label || 'Блок вопросов',
    })),
  ];
  const selectPage = (id: string) => {
    warn('');
    select(id);
  };
  const removePage = (id: string) => {
    const index = d.steps.findIndex((step) => step.id === id);
    if (!editable || index < 0) return;
    if (activePage === id) selectPage(d.steps[index - 1]?.id ?? welcomeId);
    set({ steps: d.steps.filter((step) => step.id !== id) });
  };
  const movePage = (from: number, to: number) => {
    // The pinned welcome page is not part of the participant's step list.
    if (!editable || from === 0 || to === 0) return;
    set({ steps: arrayMove(d.steps, from - 1, to - 1) });
  };
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const add = (key: string, target = active, afterBlock?: string) => {
    if (busy || readOnly) return;
    const steps = [...d.steps];
    const index = target ? steps.indexOf(target) : -1;
    const field =
      key in fieldTypes
        ? question(
            '',
            key as Question['type'],
            ['radio', 'checkbox'].includes(key) ? ['Вариант 1', 'Вариант 2'] : [],
          )
        : null;
    setOpen(false);
    let next: Step;
    if (field && target) {
      const fields = target.fields ?? [];
      if (fields.length + (target.type === 'material' ? target.beforeFields?.length ?? 0 : 0) >= 50)
        return warn('На странице может быть до 50 вопросов. Добавьте новый блок вопросов.');
      const blocks = [...blocksFor(target)];
      const position = blocks.findIndex((block) => (block?.id ?? target.id) === afterBlock);
      blocks.splice(position < 0 ? blocks.length : position + 1, 0, field);
      next = withBlockOrder(target, blocks);
      steps[index] = next;
    } else {
      if (steps.length >= 150) return warn('В тесте может быть до 150 шагов.');
      next = key === 'material' ? material() : field ? questions(field) : questions();
      steps.splice(index + 1, 0, next);
    }
    warn('');
    set({ steps });
    select(next.id);
    requestAnimationFrame(() => {
      const node = document.getElementById(field ? 'screen-question-' + field.id : 'screen-step-' + next.id);
      node?.scrollIntoView({ block: 'center' });
      node?.focus({ preventScroll: true });
    });
  };
  const panel = (
    <ToolPanel
      items={tools}
      title=""
      iconColor="var(--semantic-icon-brand)"
      searchPlaceholder="Поиск по панели"
      isCompact={!mobile}
      clickToAdd
      tapToAdd={mobile}
      onFieldAdd={(key) => add(key)}
    />
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={detectCollision}
      onDragStart={({ active: dragged }) => {
        const data = dragged.data.current;
        if (!data) return;
        const key = data.fieldKey as Question['type'] | undefined;
        const existing = active && blocksFor(active).find((field) => field?.id === dragged.id);
        const field = existing || (key && key in fieldTypes
          ? question('', key, key === 'radio' || key === 'checkbox' ? ['Вариант 1', 'Вариант 2'] : [])
          : undefined);
        setDrag({ label: data.label, field: field ? { ...field, description: '' } : undefined });
      }}
      onDragOver={({ active: dragged, over }) => {
        if (dragged.data.current?.source === 'panel' && over) {
          const id = String(over.id);
          setDropTarget(id.startsWith(dropSlotPrefix) ? id.slice(dropSlotPrefix.length) : id);
        }
      }}
      onDragCancel={() => {
        setDrag(null);
        setDropTarget(null);
      }}
      onDragEnd={({ active: dragged, over }) => {
        setDrag(null);
        setDropTarget(null);
        if (!editable || !over) return;
        const data = dragged.data.current;
        const overId = String(over.id);
        const target = overId.startsWith(dropSlotPrefix) ? overId.slice(dropSlotPrefix.length) : overId;
        if (data?.source === 'panel' && typeof data.fieldKey === 'string') {
          add(data.fieldKey, active, target);
        } else if (data?.source === 'screen-block' && active) {
          const blocks = blocksFor(active);
          const from = blocks.findIndex((field) => (field?.id ?? active.id) === dragged.id);
          const to = blocks.findIndex((field) => (field?.id ?? active.id) === target);
          if (from >= 0 && to >= 0 && from !== to) {
            const next = withBlockOrder(active, arrayMove(blocks, from, to));
            set({ steps: d.steps.map((step) => step === active ? next : step) });
          }
        }
      }}
    >
      <div className="form-editor__body sc-editor">
        {!readOnly && !mobile && (
          <aside aria-label="Шаги и вопросы" inert={busy} className="sc-toolbox">
            {panel}
          </aside>
        )}
        <div className="sc-page-workspace">
          <PageNavigation
            pages={pages}
            activeId={activePage}
            onSelect={selectPage}
            onMove={editable ? movePage : undefined}
            onRemove={editable ? removePage : undefined}
            addAction={
              !readOnly && (
                <Menu
                  trigger={
                    <IconButton
                      type="button"
                      size="compact"
                      variant="ghost"
                      aria-label="Добавить страницу"
                      title="Добавить страницу"
                      disabled={busy}
                    >
                      <Plus aria-hidden />
                    </IconButton>
                  }
                >
                  <DropdownMenuItem onSelect={() => add('material', d.steps.at(-1))}>
                    <ImagePlus aria-hidden />
                    Изображение
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => add('questions', d.steps.at(-1))}>
                    <FolderOpen aria-hidden />
                    Блок вопросов
                  </DropdownMenuItem>
                </Menu>
              )
            }
          />
          <ScreenCanvas key={activePage}>
            {warning && (
              <div role="alert" className="sc-error">
                {warning}
              </div>
            )}
            <form
              className="sc-form"
              aria-label="Сценарий теста"
              onSubmit={(event) => event.preventDefault()}
            >
              <fieldset disabled={busy} className="sc-stack">
                {activePage === welcomeId && (
                  <section
                    aria-label="Приветствие"
                    style={{
                      ...canvasCardStyle,
                      border: '1px solid ' + CANVAS_CARD_BORDER,
                      padding: 'var(--space-16px)',
                    }}
                  >
                    <FieldTextInputs
                      isTextBlock
                      title={d.welcomeTitle ?? d.name}
                      description={d.welcome}
                      titleMaxLength={500}
                      descriptionMaxLength={2000}
                      onTitleChange={(welcomeTitle) => set({ welcomeTitle })}
                      onDescriptionChange={(welcome) => set({ welcome })}
                    />
                  </section>
                )}
                {d.steps.map(
                  (step, index) =>
                    activePage === step.id && (
                      <StepEditor
                        key={step.id}
                        {...props}
                        step={step}
                        index={index}
                        dropTarget={dropTarget}
                        onMove={(offset) => movePage(index + 1, index + 1 + offset)}
                        onRemove={() => removePage(step.id)}
                      />
                    ),
                )}
                {dropTarget === canvasId && <ScreenDropSlot target={canvasId} />}
              </fieldset>
            </form>
          </ScreenCanvas>
        </div>
        {!readOnly && mobile && (
          <>
            <Button className="sc-open-tools" disabled={busy} onClick={() => setOpen(true)}>
              <Plus />
              Добавить шаг или вопрос
            </Button>
            <Drawer
              open={open}
              placement="bottom"
              height="80%"
              title="Добавить шаг или вопрос"
              onClose={() => setOpen(false)}
              styles={{ body: { padding: 0 } }}
            >
              {panel}
            </Drawer>
          </>
        )}
      </div>
      <DragOverlay dropAnimation={null}>
        {drag && (drag.field
          ? <CanvasFieldOverlay field={drag.field} />
          : <CanvasDragPreview><strong>{drag.label}</strong></CanvasDragPreview>)}
      </DragOverlay>
    </DndContext>
  );
}

const quickSeconds = 60;

function DisplayDuration({
  timeoutMs,
  disabled,
  onChange,
}: {
  timeoutMs: number;
  disabled: boolean;
  onChange: (ms: number) => void;
}) {
  const seconds = timeoutMs / 1000;
  // Keep the scale fixed while dragging, including drafts with longer durations.
  const [maximum, setMaximum] = useState(() => Math.max(quickSeconds, Math.ceil(seconds)));
  const label = 'Сколько секунд показывать изображение?';
  return (
    <div className="grid gap-1">
      <span className="text-[13px] font-medium">{label}</span>
      <div className="sc-duration">
        <input
          aria-label="Время показа, с"
          type="number"
          min={1}
          max={86400}
          step="any"
          value={seconds || ''}
          disabled={disabled}
          onFocus={(event) => event.target.select()}
          onChange={(event) => {
            const next = Math.min(86400, Math.max(0, Number(event.target.value)));
            setMaximum(Math.max(quickSeconds, Math.ceil(next)));
            onChange(Math.round(next * 1000));
          }}
          onBlur={() => {
            if (seconds < 1) onChange(1000);
          }}
        />
        <Slider
          ariaLabelForHandle={label}
          min={1}
          max={maximum}
          step={1}
          value={seconds}
          disabled={disabled}
          onChange={(value) => onChange(value * 1000)}
        />
      </div>
    </div>
  );
}

function StepEditor({
  study,
  onChange,
  upload,
  busy,
  readOnly,
  step,
  index,
  onMove,
  onRemove,
  dropTarget,
}: BuilderProps & {
  step: Step;
  index: number;
  onMove: (offset: number) => void;
  onRemove: () => void;
  dropTarget: string | null;
}) {
  const d = study.draft;
  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<(typeof devices)[number] | null>(null);
  const previewAsset = step.type === 'material' && previewDevice
    ? study.assets[step.assets[previewDevice] ?? '']
    : undefined;
  const uploadedDevices = step.type === 'material'
    ? devices.filter((device) => study.assets[step.assets[device] ?? ''])
    : [];
  const missingDevices = step.type === 'material'
    ? d.devices.filter((device) => !study.assets[resolveAsset(step, device, d.scale) ?? ''])
    : [];
  const set = (p: Partial<Draft>) => onChange({ ...study, draft: { ...d, ...p } });
  const fields = step.fields ?? [];
  const replace = (s: Step) => set({ steps: d.steps.map((x, i) => (i === index ? s : x)) });
  const file = async (device: (typeof devices)[number], input: HTMLInputElement) => {
    const value = input.files?.[0];
    input.value = '';
    if (!value || busy || readOnly || step.type !== 'material') return;
    if (value.size > 20 * 1024 * 1024) {
      setError('Максимальный размер файла — 20 МиБ.');
      return;
    }
    const form = new FormData();
    form.append('file', value);
    setError('');
    upload(true);
    setProgress(names[device]);
    try {
      const { data } = await api.post<Asset & { id: string }>('/screens/' + study.id + '/assets', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const next = { ...step, assets: { ...step.assets, [device]: data.id } };
      onChange({
        ...study,
        assets: { ...study.assets, [data.id]: data },
        draft: { ...d, steps: d.steps.map((s, i) => (i === index ? next : s)) },
      });
    } catch (e) {
      setError(message(e));
    } finally {
      upload(false);
      setProgress('');
    }
  };
  const beforeFields = step.type === 'material' ? step.beforeFields ?? [] : [];
  const blocks = blocksFor(step);
  const moveField = (position: number, offset: number) => {
    replace(withBlockOrder(step, arrayMove(blocks, position, position + offset)));
  };
  const renderField = (field: Question, position: number, side: 'beforeFields' | 'fields') => {
    const source = side === 'beforeFields' ? beforeFields : fields;
    const update = (next: Question[]) => replace({ ...step, [side]: next });
    return (
      <FieldEditor
        key={field.id}
        f={field}
        disabled={busy}
        canMoveUp={position > 0}
        canMoveDown={position < blocks.length - 1}
        move={(offset) => moveField(position, offset)}
        change={(value) => update(source.map((f) => f.id === field.id ? value : f))}
        remove={() => update(source.filter((f) => f.id !== field.id))}
      />
    );
  };
  const stepCard = (
    <div key={step.id} className="sc-card sc-stack sc-survey-block">
      <div className="sc-line">
        <h2>Шаг {index + 1} · {step.type === 'material' ? 'Материал' : 'Вопросы'}</h2>
        {step.type === 'material' && (
          <Button size="sm" variant="outline" aria-haspopup="dialog" onClick={() => setSettingsOpen(true)}>
            <Settings2 aria-hidden />
            Настроить
          </Button>
        )}
      </div>
      {step.type === 'material' && (
        <>
          <label>
            Инструкция участнику
            <textarea
              rows={2}
              maxLength={2000}
              value={step.instruction}
              placeholder="Что нужно сделать на этом экране?"
              onChange={(e) => replace({ ...step, instruction: e.target.value })}
            />
          </label>
          {uploadedDevices.length > 0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-2" role="group" aria-label="Изображения">
              {uploadedDevices.map((device) => (
                <Button
                  key={device}
                  variant="link"
                  aria-haspopup="dialog"
                  onClick={() => setPreviewDevice(device)}
                >
                  {names[device]}
                </Button>
              ))}
            </div>
          )}
          {(uploadedDevices.length === 0 || missingDevices.length > 0) && (
            <AppAlert
              type="warning"
              showIcon
              title={uploadedDevices.length === 0
                ? 'Изображения не загружены'
                : 'Нет изображения для устройства «' + names[missingDevices[0]] + '»'}
              description="Загрузите файлы в настройках материала."
            />
          )}
          <div className="flex flex-wrap gap-2" role="group" aria-label="Настройки просмотра">
            <SettingTag hint={modeHints[step.end.mode]}>{modes[step.end.mode]}</SettingTag>
            {step.end.timeoutMs !== null && (
              <SettingTag hint={step.end.mode === 'first_click'
                ? 'Максимальное время на поиск. По его истечении задание завершится.'
                : 'Столько времени участник видит изображение.'}>
                {`${step.end.timeoutMs / 1000} с`}
              </SettingTag>
            )}
            {step.end.mode === 'first_click' && step.end.allowNotFound && (
              <SettingTag hint="Участник может завершить задание, если не нашёл нужный элемент.">
                Кнопка «Не нашёл»
              </SettingTag>
            )}
            {step.maps.clicks && (
              <SettingTag hint="Карта в результатах показывает, где участники нажимали на изображение.">
                Клики и касания
              </SettingTag>
            )}
            {step.maps.scroll && (
              <SettingTag hint="Карта в результатах показывает, как далеко участники прокрутили изображение.">
                Прокрутка
              </SettingTag>
            )}
            {!step.maps.clicks && !step.maps.scroll && (
              <SettingTag hint="Для этого материала карты кликов и прокрутки отключены.">
                Без карт взаимодействий
              </SettingTag>
            )}
          </div>
          <SettingsDrawer
            open={settingsOpen}
            title="Настройки материала"
            closeLabel="Закрыть настройки материала"
            keyboard={!progress}
            onClose={() => {
              if (!progress) setSettingsOpen(false);
            }}
          >
            <div className="sc sv-ui">
              <fieldset disabled={busy || readOnly} className="sc-stack m-0 min-w-0 border-0 p-0">
                <div className="sc-stack">
                  {devices.map((device) => {
                    const asset = study.assets[step.assets[device] ?? ''];
                    const Icon = device === 'desktop' ? Monitor : Smartphone;
                    return (
                      <div key={device} className="sc-stack">
                        <h3 className="flex items-center gap-2">
                          <Icon size={17} aria-hidden />
                          {names[device]}
                        </h3>
                        <label className="sc-file">
                          {asset && <img src={asset.url} alt={names[device]} />}
                          <strong>{asset ? 'Заменить изображение' : 'Загрузить изображение'}</strong>
                          <small>
                            {asset ? asset.width + ' × ' + asset.height + ' px' : 'PNG, JPG или WebP до 20 МиБ'}
                          </small>
                          <input
                            aria-label={'Загрузить · ' + names[device]}
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(e) => void file(device, e.target)}
                          />
                        </label>
                        {asset && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              const assets = { ...step.assets };
                              delete assets[device];
                              replace({ ...step, assets });
                            }}
                          >
                            Убрать из шага
                          </Button>
                        )}
                        {!asset && d.scale && Object.keys(step.assets).length > 0 && (
                          <small>Будет использована другая версия по ширине экрана.</small>
                        )}
                      </div>
                    );
                  })}
                </div>
                {progress && <p role="status">Загружаем · {progress}…</p>}
                {error && (
                  <p role="alert" className="sc-error">
                    {error}
                  </p>
                )}
                <h3>Завершение просмотра</h3>
                <div className="sc-options">
                  {Object.entries(modes).map(([k, label]) => (
                    <button
                      type="button"
                      key={k}
                      aria-pressed={step.end.mode === k}
                      onClick={() =>
                        step.end.mode !== k &&
                        replace({
                          ...step,
                          end: {
                            mode: k as Material['end']['mode'],
                            allowNotFound: k === 'first_click',
                            timeoutMs: k === 'timer' ? 5000 : null,
                          },
                        })
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {step.end.mode === 'first_click' && (
                  <>
                    <Checkbox className="sc-check"
                      checked={step.end.allowNotFound}
                      onChange={(e) =>
                        replace({ ...step, end: { ...step.end, allowNotFound: e.target.checked } })
                      }
                    >
                      Кнопка «Не нашёл»
                    </Checkbox>
                    <Checkbox className="sc-check"
                      checked={step.end.timeoutMs !== null}
                      onChange={(e) =>
                        replace({ ...step, end: { ...step.end, timeoutMs: e.target.checked ? 20000 : null } })
                      }
                    >
                      Ограничить время
                    </Checkbox>
                  </>
                )}
                {step.end.timeoutMs !== null && (
                  <DisplayDuration
                    key={step.end.mode}
                    timeoutMs={step.end.timeoutMs}
                    disabled={busy}
                    onChange={(timeoutMs) => replace({ ...step, end: { ...step.end, timeoutMs } })}
                  />
                )}
                <h3>Карты взаимодействий</h3>
                <div className="sc-line">
                  {(['clicks', 'scroll'] as const).map((k) => (
                    <Checkbox
                      key={k}
                      disabled={busy}
                      checked={step.maps[k]}
                      onChange={(e) => replace({ ...step, maps: { ...step.maps, [k]: e.target.checked } })}
                    >
                      {k === 'clicks' ? 'Клики и касания' : 'Прокрутка'}
                    </Checkbox>
                  ))}
                </div>
              </fieldset>
            </div>
          </SettingsDrawer>
          <AppModal
            open={!!previewDevice}
            title={previewDevice ? 'Изображение · ' + names[previewDevice] : 'Изображение'}
            footer={null}
            width={960}
            onCancel={() => setPreviewDevice(null)}
          >
            {previewAsset && previewDevice && (
              <img
                className="mx-auto block max-h-[75dvh] max-w-full object-contain"
                src={previewAsset.url}
                alt={'Изображение для устройства «' + names[previewDevice] + '»'}
              />
            )}
          </AppModal>
        </>
      )}
      <footer className="sc-line sc-step-actions">
        <FieldMoveControls
          canMoveUp={step.type === 'material' ? beforeFields.length > 0 : index > 0}
          canMoveDown={step.type === 'material' ? fields.length > 0 : index < d.steps.length - 1}
          onMoveUp={() => step.type === 'material' ? moveField(beforeFields.length, -1) : onMove(-1)}
          onMoveDown={() => step.type === 'material' ? moveField(beforeFields.length, 1) : onMove(1)}
        />
        <IconButton
          size="sm"
          variant="ghost"
          aria-label={step.type === 'material' ? 'Удалить материал' : 'Удалить страницу вопросов'}
          className="text-[color:var(--app-error)]"
          onClick={() => {
            if (step.type === 'material' && (beforeFields.length || fields.length)) {
              if (!window.confirm('Удалить материал? Вопросы останутся на странице.')) return;
              replace({ id: step.id, type: 'questions', fields: [...beforeFields, ...fields] });
            } else if (window.confirm('Удалить шаг из черновика?')) onRemove();
          }}
        >
          <Trash2 aria-hidden />
        </IconButton>
      </footer>
    </div>
  );
  return (
    <section
      className="sc-stack sc-step"
      id={'screen-step-' + step.id}
      tabIndex={-1}
      aria-label={'Шаг ' + (index + 1)}
    >
      {step.type === 'questions' && stepCard}
      <SortableContext items={blocks.map((field) => field?.id ?? step.id)} strategy={verticalListSortingStrategy}>
        {blocks.map((field, position) => {
          const id = field?.id ?? step.id;
          return (
            <SortableScreenBlock key={id} id={id} label={field ? field.label || fieldTypes[field.type] : 'Материал'}
              disabled={busy || !!readOnly || blocks.length < 2} showSlot={dropTarget === id}>
              {field ? renderField(field, position, position < beforeFields.length ? 'beforeFields' : 'fields') : stepCard}
            </SortableScreenBlock>
          );
        })}
      </SortableContext>
      {beforeFields.length + fields.length >= 50 && (
        <small>На странице уже 50 вопросов. Для следующих добавьте новый блок вопросов.</small>
      )}
    </section>
  );
}
