import { ContentBlock, ContentBlockHeader } from '@/components/ui/content-block';
import { IconButton } from '@/components/ui/icon-button';
import { ArrowLeft, Eye, Plus, Undo2 } from 'lucide-react';
import { Drawer } from '@/components/ui/drawer';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Drawer as BottomDrawer, Tabs } from 'antd';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { toast } from 'sonner';
import { AppModal as Modal } from '@/shared/ui/AppModal';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { AiButton } from '@/shared/ui/AiButton';
import {
  ArrowLeftOutlined,
  DeleteOutlined,
  EyeOutlined,
  PlusOutlined,
  RobotOutlined,
} from '../materialIcons';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
} from '@dnd-kit/core';
import type { DragEndEvent, DragOverEvent, DragStartEvent } from '@dnd-kit/core';
import { PanelDropTargetContext } from './panelDropTarget';
import { arrayMove } from '@dnd-kit/sortable';

import { ToolPanel } from '../ToolPanel';
import { IconDefaultButton } from '../IconDefaultButton';
import { FormCanvas } from './FormCanvas';
import { AutoGrowInput } from './AutoGrowInput';
import { AiFormBuilderPanel, type ChatEntry, type MethodologyState } from './AiFormBuilderPanel';
import { chatHistoryToKeep } from './aiChatHistory';
import { CanvasFieldOverlay } from './DroppedFieldCard';
import { useFormStore } from '../../hooks/useFormStore';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { collectFieldIds } from '../../formily/collectFieldIds';
import {
  FormFillRenderer,
  type FormFillRendererHandle,
} from '../form-fill/FormFillRenderer';
import {
  FIELD_TYPES_WITH_OPTIONS,
  PANEL_KEY_TO_FIELD_TYPE,
  isGroupCanvas,
  groupIdFromCanvas,
  type DragData,
  type FieldOption,
  type FormFieldInstance,
  type FormFieldType,
  type FormPageInstance,
} from '../../types/form-builder.types';
import { getDefaultFieldConfig } from '../../utils/fieldConfig';
import { FormTextBlock } from '../../formily/components/FormTextBlock';
import { surveyPath } from '../../survey-logic/surveyLogic';
import { useSurveyNavigation } from '../../survey-logic/useSurveyNavigation';
import { logicProblems, removePageReferences } from '../../survey-logic/surveyLogicEditor';
import { SurveyLogicContext } from './SurveyLogicContext';
import { PageLogicBar } from './PageLogicBar';
import { moveFieldByOffset } from '../../utils/fieldMove.utils';
import { useResearchUnsavedChanges } from '../../hooks/useResearchUnsavedChanges';
import { IS_CLASSIC } from '../../config/design';
import { CANVAS_BACKGROUND } from './canvasStyle';

// ─── Public props ─────────────────────────────────────────────────────────────

export interface FormEditorProps {
  pageTitle: string;
  saveButtonLabel?: string;
  initialTitle?: string;
  initialPages?: FormPageInstance[];
  initialFields?: FormFieldInstance[];
  /** aiHistory is the AI chat worth keeping with the saved version (errors and open proposals dropped) */
  onSave: (
    title: string,
    pages: FormPageInstance[],
    methodology?: MethodologyState,
    aiHistory?: ChatEntry[],
  ) => Promise<void>;
  onBack: () => void;
  /** 'survey' switches the AI builder to methodology-aware survey generation */
  mode?: 'form' | 'survey';
  initialMethodology?: MethodologyState;
  initialAiEntries?: ChatEntry[];
  headerContent?: ReactNode;
  /** The new design: a mark right after the name in the header (the survey status) */
  borderlessTitle?: boolean;
  titleBadge?: ReactNode;
  /** The chat is written here only when the survey is saved: leaving without saving forgets it */
  aiHistoryStorageKey?: string;
  /** Start with the AI chat open, on any screen width */
  initialAiOpen?: boolean;
  /** Sent to the AI chat as soon as the editor opens */
  initialAiPrompt?: string;
  /** Editable text that is never sent automatically. */
  initialAiDraft?: string;
}

// ─── HeaderTitleInput ─────────────────────────────────────────────────────────

/**
 * The new design: the name of the form is edited right in the header. The field is as wide as its text
 * (a hidden copy of the text sets the width), so the badge can stand right after the name.
 */
const HeaderTitleInput = ({
  borderless,
  value,
  onChange,
  error,
  placeholder,
  label,
}: {
  borderless?: boolean;
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  placeholder: string;
  label: string;
}) => (
  <div className="form-editor__title" data-borderless={borderless || undefined}>
    <div className="form-editor__title-box" data-value={value || placeholder}>
      {/* A textarea, so a long name wraps like the title of the survey page instead of being cut */}
      <textarea
        className="form-editor__title-input"
        rows={1}
        value={value}
        placeholder={placeholder}
        aria-label={label}
        aria-invalid={error ? true : undefined}
        maxLength={200}
        onChange={(event) => onChange(event.target.value.replace(/\r?\n/g, ' '))}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
      />
    </div>
    {error ? <div className="form-editor__title-error">{error}</div> : null}
  </div>
);

// ─── FormTitleInput ───────────────────────────────────────────────────────────

interface FormTitleInputProps {
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  placeholder?: string;
}

const FormTitleInput = ({
  value,
  onChange,
  error,
  placeholder = 'Название формы',
}: FormTitleInputProps) => {
  return (
    <div>
      <AutoGrowInput
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        aria-invalid={error ? true : undefined}
        style={{
          padding: 0,
          fontFamily: 'var(--app-font-display)',
          fontSize: '1.5rem',
          fontWeight: 400,
          lineHeight: 1.33,
          color: 'var(--app-text)',
          background: 'transparent',
          width: '100%',
          border: 'none',
          outline: 'none',
        }}
      />
      {error ? (
        <div
          style={{
            color: 'var(--app-text-error)',
            fontSize: '0.75rem',
            marginTop: 4,
          }}
        >
          {error}
        </div>
      ) : null}
    </div>
  );
};

// ─── Panel drag overlay chip ──────────────────────────────────────────────────

const PanelDragChip = ({ label }: { label: string }) => {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '8px 16px',
        background: 'var(--app-surface)',
        border: '1px solid var(--app-primary)',
        borderRadius: 'var(--app-radius-pill)',
        boxShadow: 'var(--app-elevation-2)',
        color: 'var(--app-primary)',
        fontSize: 13,
        fontWeight: 500,
        whiteSpace: 'nowrap',
        cursor: 'grabbing',
        userSelect: 'none',
      }}
    >
      {label}
    </div>
  );
};

// ─── Active drag state ────────────────────────────────────────────────────────

type ActiveDragInfo =
  | { source: 'panel'; label: string; field: FormFieldInstance | null }
  | { source: 'canvas'; fieldId: string }
  | null;

interface PendingDeletion {
  field: FormFieldInstance;
  pageId: string;
  parentGroupId: string | null;
  index: number;
  expiresAt: number;
  timeoutId: number;
}

// ─── Tool-panel drop zone ─────────────────────────────────────────────────────

export const TOOL_PANEL_DROP_ID = 'tool-panel';

const DELETION_NOTIFICATION_KEY = 'form-editor-deletion-undo';

/** Where the app shell collapses its sidebar the builder also goes single-column (bottom sheet + drawer) */
const MOBILE_QUERY = '(max-width: 1055px)';

/** The AI chat opens by default only where there is room for it next to the toolbox and canvas */
const AI_PANEL_DEFAULT_QUERY = '(min-width: 1280px)';

interface ToolPanelDropZoneProps {
  isCanvasDragging: boolean;
  width: number;
  onResizeStart: (event: React.MouseEvent<HTMLDivElement>) => void;
  children: ReactNode;
}

const ToolPanelDropZone = ({
  isCanvasDragging,
  width,
  onResizeStart,
  children,
}: ToolPanelDropZoneProps) => {
  const { setNodeRef, isOver } = useDroppable({ id: TOOL_PANEL_DROP_ID });

  const deleteMode = isCanvasDragging && isOver;

  return (
    <div
      ref={setNodeRef}
      style={{
        position: 'relative',
        width,
        minWidth: IS_CLASSIC ? width : 0,
        maxWidth: IS_CLASSIC ? undefined : '42%',
        height: '100%',
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          flex: 1,
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          marginInlineEnd: !IS_CLASSIC && !deleteMode ? 20 : 0,
          // New design: no line between the panel and the canvas, they are one surface
          borderRight: deleteMode
            ? '2px dashed var(--app-error)'
            : IS_CLASSIC ? '1px solid var(--app-border-secondary)' : '1px solid transparent',
          background: deleteMode
            ? 'color-mix(in srgb, var(--app-error) 10%, var(--app-surface))'
            : 'var(--app-surface)',
          transition: 'background 150ms ease, border-color 150ms ease, border-width 150ms ease',
          overflow: 'hidden',
        }}
      >
        {deleteMode ? (
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '24px 32px',
            }}
          >
            <DeleteOutlined style={{ fontSize: 32, color: 'var(--app-error)' }} />
          </div>
        ) : (
          children
        )}
      </div>
      <div
        onMouseDown={onResizeStart}
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          width: 3,
          cursor: 'col-resize',
          background: 'transparent',
        }}
      />
    </div>
  );
};

// ─── Field helpers ────────────────────────────────────────────────────────────

const needsOptions = (type: FormFieldType): boolean =>
  FIELD_TYPES_WITH_OPTIONS.has(type);

const createDefaultOptions = (): FieldOption[] => [
  { id: crypto.randomUUID(), label: 'Вариант 1' },
  { id: crypto.randomUUID(), label: 'Вариант 2' },
];

const createField = (type: FormFieldType): FormFieldInstance => ({
  id: crypto.randomUUID(),
  type,
  label: '',
  description: '',
  required: false,
  options: needsOptions(type) ? createDefaultOptions() : undefined,
  children: type === 'group' ? [] : undefined,
  config: getDefaultFieldConfig(type),
});

// ─── Inline preview panel (multi-page) ───────────────────────────────────────

const cloneField = (field: FormFieldInstance): FormFieldInstance => {
  if (typeof structuredClone === 'function') {
    return structuredClone(field);
  }
  return JSON.parse(JSON.stringify(field)) as FormFieldInstance;
};

type FieldLocation =
  | { parentGroupId: null; index: number; field: FormFieldInstance }
  | { parentGroupId: string; index: number; field: FormFieldInstance };

const findFieldLocation = (
  fields: FormFieldInstance[],
  fieldId: string,
): FieldLocation | null => {
  const topIndex = fields.findIndex((field) => field.id === fieldId);
  if (topIndex !== -1) {
    return { parentGroupId: null, index: topIndex, field: fields[topIndex] };
  }

  for (const field of fields) {
    if (field.type !== 'group' || !field.children) continue;
    const childIndex = field.children.findIndex((child) => child.id === fieldId);
    if (childIndex !== -1) {
      return {
        parentGroupId: field.id,
        index: childIndex,
        field: field.children[childIndex],
      };
    }
  }

  return null;
};

interface InlinePreviewProps {
  formTitle: string;
  pages: FormPageInstance[];
  compact?: boolean;
}

const InlinePreview = ({ formTitle, pages, compact = false }: InlinePreviewProps) => {
  const store = useFormStore();
  const fillRef = useRef<FormFillRendererHandle>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  /** Set after «Отправить»: which ending the answers led to (null — the default one) */
  const [finished, setFinished] = useState<{ ending: number | null } | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // The preview follows answer jumps the same way the respondent's form does
  const nav = useSurveyNavigation(pages);
  const hasPages = nav.current >= 0;
  const currentPage = hasPages ? pages[nav.current] : null;
  const isFirst = nav.isFirst;
  const isLast = nav.isLast;

  const scrollToTop = () => {
    if (containerRef.current) {
      containerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const restart = () => {
    fillRef.current?.resetFields();
    nav.reset();
    setFinished(null);
    scrollToTop();
  };

  const handleSubmit = async () => {
    const raw = fillRef.current?.getFieldsValue() ?? {};
    const path = surveyPath(pages, raw);
    try {
      await fillRef.current?.validateFields(
        path.pages.flatMap((index) => collectFieldIds(pages[index].fields)).filter((id) => path.shown.has(id)),
      );
      setIsSubmitting(true);
      await new Promise<void>((resolve) => setTimeout(resolve, 500));
      setFinished({ ending: path.ending });
      scrollToTop();
    } catch {
      // Validation errors are shown inline
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNext = async () => {
    if (!currentPage) return;
    const ids = collectFieldIds(currentPage.fields).filter((id) => nav.shown.has(id));
    try {
      await fillRef.current?.validateFields(ids);
    } catch {
      return; // Validation errors are shown inline
    }
    const step = nav.goNext(fillRef.current?.getFieldsValue() ?? {});
    if (step.kind === 'end') {
      void handleSubmit();
      return;
    }
    scrollToTop();
  };

  const handleBack = () => {
    nav.goBack();
    scrollToTop();
  };

  if (finished) {
    const endingBlocks =
      finished.ending !== null
        ? pages[finished.ending].fields.filter((field) => field.type === 'textBlock')
        : [];
    return (
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: compact ? 16 : 24 }}>
        <div style={{ maxWidth: 560, margin: '48px auto', textAlign: 'center' }}>
          {endingBlocks.length > 0 ? (
            endingBlocks.map((block) => (
              <FormTextBlock key={block.id} title={block.label} text={block.description} />
            ))
          ) : (
            <h3>Спасибо за участие!</h3>
          )}
          <p style={{ color: 'var(--app-text-secondary)', fontSize: 13 }}>
            Так выглядит завершение. Ответы в предпросмотре не сохраняются.
          </p>
          <Button onClick={restart}>Пройти заново</Button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{
        flex: 1,
        minHeight: 0,
        overflowY: 'auto',
        background: 'var(--app-bg)',
        padding: compact ? 16 : 24,
      }}
    >
      <div style={{ maxWidth: 680, margin: '0 auto' }}>
        {formTitle && (
          <h4 style={{ marginBottom: 24 }}>{formTitle}</h4>
        )}

        {hasPages && currentPage && currentPage.fields.length > 0 ? (
          <>
            <FormFillRenderer
              ref={fillRef}
              pages={pages}
              pageIndex={nav.current}
              shown={nav.shown}
              legacyStore={store}
              onValuesChange={nav.onValuesChange}
            />

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 10,
                marginTop: 24,
              }}
            >
              {!isFirst && (
                <Button size="large" onClick={handleBack}>
                  Назад
                </Button>
              )}
              {!isLast && (
                <Button
                  size="large"
                  type="primary"
                  onClick={handleNext}
                  style={{ marginLeft: 'auto', minWidth: 140 }}
                >
                  Далее
                </Button>
              )}
              {isLast && (
                <Button
                  size="large"
                  type="primary"
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  style={{ marginLeft: 'auto', minWidth: 140 }}
                >
                  {isSubmitting ? 'Отправка...' : 'Отправить'}
                </Button>
              )}
            </div>
          </>
        ) : (
          <div style={{ textAlign: 'center', padding: '48px 0' }}>
            <span style={{ color: 'var(--app-text-secondary)' }}>
              В форму не добавлено ни одного поля.
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── FormEditor ───────────────────────────────────────────────────────────────

export const FormEditor = ({
  pageTitle,
  saveButtonLabel = 'Сохранить',
  initialTitle = '',
  initialPages,
  initialFields = [],
  onSave,
  onBack,
  mode = 'form',
  initialMethodology,
  initialAiEntries = [],
  headerContent,
  borderlessTitle,
  titleBadge,
  aiHistoryStorageKey,
  initialAiOpen = false,
  initialAiPrompt,
  initialAiDraft = '',
}: FormEditorProps) => {
  const isSurvey = mode === 'survey';
  const entityName = isSurvey ? 'опроса' : 'формы';
  const [methodology, setMethodology] = useState<MethodologyState>(
    initialMethodology ?? { meta: null, summary: null },
  );
  // AI chat history is kept here: the panel unmounts in preview mode and when it is closed
  const [aiEntries, setAiEntries] = useState<ChatEntry[]>(initialAiEntries);
  const [aiDraft, setAiDraft] = useState(initialAiDraft);
  const [pendingAiPrompt, setPendingAiPrompt] = useState(initialAiPrompt?.trim() || undefined);
  const [initialAiCount] = useState(initialAiEntries.length);
  const [formTitle, setFormTitle] = useState<string>(initialTitle);
  const resolvedInitialPages: FormPageInstance[] =
    initialPages && initialPages.length
      ? initialPages
      : [
          {
            id: crypto.randomUUID(),
            title: 'Страница 1',
            fields: initialFields,
          },
        ];

  const [pages, setPages] = useState<FormPageInstance[]>(resolvedInitialPages);
  const [activePageId, setActivePageId] = useState<string>(
    resolvedInitialPages[0]?.id ?? crypto.randomUUID(),
  );
  const [toolboxWidth, setToolboxWidth] = useState<number>(isSurvey ? 280 : 360);
  const resizeStateRef = useRef<{ startX: number; startWidth: number } | null>(null);
  const [activeDrag, setActiveDrag] = useState<ActiveDragInfo>(null);
  // Droppable under the pointer while dragging a field from the panel (drop-position hint)
  const [panelDropTargetId, setPanelDropTargetId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const savingNavigation = useRef(false);
  const initialState = useRef(JSON.stringify({ title: initialTitle, pages: resolvedInitialPages, methodology: initialMethodology ?? { meta: null, summary: null } }));
  const hasUnsavedChanges = JSON.stringify({ title: formTitle, pages, methodology }) !== initialState.current;
  // A conversation that was not saved is lost on leaving, so it counts as unsaved work too
  const aiChatChanged = aiEntries.length !== initialAiCount || Boolean(pendingAiPrompt);
  useResearchUnsavedChanges(hasUnsavedChanges || aiChatChanged || aiDraft.trim().length > 0, savingNavigation);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [deletePageId, setDeletePageId] = useState<string | null>(null);
  const [pendingDeletion, setPendingDeletion] = useState<PendingDeletion | null>(null);
  // Mirror of pendingDeletion: handlers read it directly, so no side effects run inside
  // setState updaters (React calls those twice in StrictMode)
  const pendingDeletionRef = useRef<PendingDeletion | null>(null);
  const updatePendingDeletion = useCallback((next: PendingDeletion | null) => {
    pendingDeletionRef.current = next;
    setPendingDeletion(next);
  }, []);
  const [undoNow, setUndoNow] = useState(() => Date.now());
  const isMobile = useMediaQuery(MOBILE_QUERY);
  // Use an icon for the back action on phones.
  const isPhone = useMediaQuery('(max-width: 767px)');
  // Narrow screens get the AI chat as a full-screen drawer that starts closed
  const [isAiPanelOpen, setIsAiPanelOpen] = useState(() => initialAiOpen || (initialAiEntries.length > 0 && window.matchMedia(AI_PANEL_DEFAULT_QUERY).matches));
  const [isToolboxOpen, setIsToolboxOpen] = useState(false);
  // Set while the bottom sheet is adding a child into a group instead of a page-level field
  const [toolboxGroupId, setToolboxGroupId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
  );

  const isCanvasDragging = activeDrag?.source === 'canvas';

  const handleToolboxResizeMouseMove = useCallback(
    (event: MouseEvent) => {
      if (!resizeStateRef.current) return;
      const { startX, startWidth } = resizeStateRef.current;
      const delta = event.clientX - startX;
      const nextWidth = Math.min(Math.max(startWidth + delta, 240), 600);
      setToolboxWidth(nextWidth);
    },
    [],
  );

  const handleToolboxResizeMouseUp = useCallback(() => {
    resizeStateRef.current = null;
    window.removeEventListener('mousemove', handleToolboxResizeMouseMove);
    window.removeEventListener('mouseup', handleToolboxResizeMouseUp);
  }, [handleToolboxResizeMouseMove]);

  const handleToolboxResizeStart = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      event.preventDefault();
      resizeStateRef.current = { startX: event.clientX, startWidth: toolboxWidth };
      window.addEventListener('mousemove', handleToolboxResizeMouseMove);
      window.addEventListener('mouseup', handleToolboxResizeMouseUp);
    },
    [toolboxWidth, handleToolboxResizeMouseMove, handleToolboxResizeMouseUp],
  );

  const activePage: FormPageInstance | undefined =
    pages.find((p) => p.id === activePageId) ?? pages[0];
  const activeFields = useMemo<FormFieldInstance[]>(
    () => activePage?.fields ?? [],
    [activePage],
  );

  // ── Answer jumps (surveys only) ──
  const activePageIndex = Math.max(0, pages.findIndex((p) => p.id === activePage?.id));
  const surveyLogic = useMemo(
    () => (isSurvey ? {
      pages,
      pageIndex: activePageIndex,
      addEndings: (endings: FormPageInstance[]) => setPages((prev) => [...prev, ...endings]),
    } : null),
    [isSurvey, pages, activePageIndex],
  );
  const allProblems = useMemo(() => (isSurvey ? logicProblems(pages) : []), [isSurvey, pages]);
  const pageProblems = useMemo(
    () => allProblems.filter((p) => p.pageIndex === activePageIndex),
    [allProblems, activePageIndex],
  );
  const problemPages = useMemo(() => new Set(allProblems.map((p) => p.pageIndex)), [allProblems]);
  const handleActivePageChange = useCallback(
    (changes: Partial<FormPageInstance>) => {
      setPages((prev) =>
        prev.map((page) => {
          if (page.id !== activePageId) return page;
          const merged: FormPageInstance = { ...page, ...changes };
          if (!merged.next) delete merged.next;
          if (!merged.ending) delete merged.ending;
          return merged;
        }),
      );
    },
    [activePageId],
  );

  useEffect(() => {
    if (!pendingDeletion) return;
    const intervalId = window.setInterval(() => {
      setUndoNow(Date.now());
    }, 250);
    return () => window.clearInterval(intervalId);
  }, [pendingDeletion]);

  useEffect(() => {
    return () => {
      if (pendingDeletion) {
        window.clearTimeout(pendingDeletion.timeoutId);
      }
    };
  }, [pendingDeletion]);

  const clearPendingDeletion = useCallback(() => {
    const prev = pendingDeletionRef.current;
    if (prev) window.clearTimeout(prev.timeoutId);
    updatePendingDeletion(null);
  }, [updatePendingDeletion]);

  const queueDeletionUndo = useCallback(
    ({
      field,
      parentGroupId,
      index,
    }: {
      field: FormFieldInstance;
      parentGroupId: string | null;
      index: number;
    }) => {
      const prev = pendingDeletionRef.current;
      if (prev) {
        window.clearTimeout(prev.timeoutId);
      }

      const now = Date.now();
      const expiresAt = now + 5000;
      const timeoutId = window.setTimeout(() => {
        if (pendingDeletionRef.current?.expiresAt === expiresAt) {
          updatePendingDeletion(null);
        }
      }, 5000);

      setUndoNow(now);
      updatePendingDeletion({
        field: cloneField(field),
        pageId: activePageId,
        parentGroupId,
        index,
        expiresAt,
        timeoutId,
      });
    },
    [activePageId, updatePendingDeletion],
  );

  const handleUndoDelete = useCallback(() => {
    const prev = pendingDeletionRef.current;
    if (!prev) return;
    window.clearTimeout(prev.timeoutId);
    updatePendingDeletion(null);

    setPages((pageList) =>
      pageList.map((page) => {
        if (page.id !== prev.pageId) return page;

        if (prev.parentGroupId === null) {
          const nextFields = [...page.fields];
          const targetIndex = Math.min(Math.max(prev.index, 0), nextFields.length);
          nextFields.splice(targetIndex, 0, cloneField(prev.field));
          return { ...page, fields: nextFields };
        }

        return {
          ...page,
          fields: page.fields.map((field) => {
            if (field.id !== prev.parentGroupId || !field.children) return field;
            const nextChildren = [...field.children];
            const targetIndex = Math.min(Math.max(prev.index, 0), nextChildren.length);
            nextChildren.splice(targetIndex, 0, cloneField(prev.field));
            return { ...field, children: nextChildren };
          }),
        };
      }),
    );
  }, [updatePendingDeletion]);

  useEffect(() => {
    if (!pendingDeletion) {
      toast.dismiss(DELETION_NOTIFICATION_KEY);
      return;
    }

    const secondsLeft = Math.max(
      1,
      Math.ceil((pendingDeletion.expiresAt - undoNow) / 1000),
    );

    toast.warning('Элемент удалён', {
      id: DELETION_NOTIFICATION_KEY,
      description: `Можно вернуть в течение ${secondsLeft} сек.`,
      duration: Infinity,
      position: 'bottom-right',
      onDismiss: clearPendingDeletion,
      action: { label: 'Вернуть', onClick: handleUndoDelete },
    });
  }, [pendingDeletion, undoNow, clearPendingDeletion, handleUndoDelete]);

  useEffect(() => () => { toast.dismiss(DELETION_NOTIFICATION_KEY); }, []);

  const setActivePageFields = useCallback(
    (updater: (fields: FormFieldInstance[]) => FormFieldInstance[]) => {
      setPages((prevPages) =>
        prevPages.map((page) =>
          page.id === activePageId ? { ...page, fields: updater(page.fields) } : page,
        ),
      );
    },
    [activePageId],
  );

  // ── Top-level field mutation ──────────────────────────────────────────────────
  const handleFieldChange = useCallback(
    (id: string, changes: Partial<FormFieldInstance>) => {
      setActivePageFields((prev) =>
        prev.map((f) => (f.id === id ? { ...f, ...changes } : f)),
      );
    },
    [setActivePageFields],
  );

  const handleFieldDelete = useCallback((id: string) => {
    const location = findFieldLocation(activeFields, id);
    if (location) {
      queueDeletionUndo(location);
    }
    setActivePageFields((prev) => prev.filter((f) => f.id !== id));
  }, [activeFields, queueDeletionUndo, setActivePageFields]);

  // ── Group child mutation ──────────────────────────────────────────────────────
  const handleGroupChildChange = useCallback(
    (groupId: string, childId: string, changes: Partial<FormFieldInstance>) => {
      setActivePageFields((prev) =>
        prev.map((f) =>
          f.id === groupId && f.children
            ? {
                ...f,
                children: f.children.map((c) =>
                  c.id === childId ? { ...c, ...changes } : c,
                ),
              }
            : f,
        ),
      );
    },
    [setActivePageFields],
  );

  const handleGroupChildDelete = useCallback(
    (groupId: string, childId: string) => {
      const group = activeFields.find((field) => field.id === groupId);
      const index = group?.children?.findIndex((child) => child.id === childId) ?? -1;
      const field = index !== -1 && group?.children ? group.children[index] : null;
      if (field && index !== -1) {
        queueDeletionUndo({
          field,
          parentGroupId: groupId,
          index,
        });
      }

      setActivePageFields((prev) =>
        prev.map((f) =>
          f.id === groupId && f.children
            ? { ...f, children: f.children.filter((c) => c.id !== childId) }
            : f,
        ),
      );
    },
    [activeFields, queueDeletionUndo, setActivePageFields],
  );

  const addFieldFromPanel = useCallback(
    (fieldKey: string) => {
      const fieldType = PANEL_KEY_TO_FIELD_TYPE[fieldKey];
      if (!fieldType) return;
      const newField = createField(fieldType);
      if (isMobile && toolboxGroupId) {
        if (fieldType === 'group') return; // groups do not nest
        setActivePageFields((prev) =>
          prev.map((f) =>
            f.id === toolboxGroupId ? { ...f, children: [...(f.children ?? []), newField] } : f,
          ),
        );
      } else {
        setActivePageFields((prev) => [...prev, newField]);
      }
      if (isMobile) {
        // Close the sheet; a page-level field lands at the end, so scroll down to it
        const toGroup = Boolean(toolboxGroupId);
        setIsToolboxOpen(false);
        setToolboxGroupId(null);
        if (!toGroup) {
          window.setTimeout(() => {
            canvasRef.current?.scrollTo({ top: canvasRef.current.scrollHeight, behavior: 'smooth' });
          }, 150);
        }
      }
    },
    [setActivePageFields, isMobile, toolboxGroupId],
  );

  const handleFieldMoveUp = useCallback(
    (fieldId: string) => {
      setActivePageFields((prev) => moveFieldByOffset(prev, fieldId, -1));
    },
    [setActivePageFields],
  );

  const handleFieldMoveDown = useCallback(
    (fieldId: string) => {
      setActivePageFields((prev) => moveFieldByOffset(prev, fieldId, 1));
    },
    [setActivePageFields],
  );

  // ── Drag start ───────────────────────────────────────────────────────────────
  const handleDragStart = useCallback((event: DragStartEvent) => {
    const data = event.active.data.current as DragData | undefined;
    if (!data) return;

    const panelFieldType = data.source === 'panel' ? PANEL_KEY_TO_FIELD_TYPE[data.fieldKey] : null;
    setActiveDrag(
      data.source === 'panel'
        ? {
            source: 'panel',
            label: data.label,
            // Dragged as the same card a field moved on the canvas shows
            field: panelFieldType ? createField(panelFieldType) : null,
          }
        : { source: 'canvas', fieldId: String(event.active.id) },
    );
  }, []);

  const handleDragOver = useCallback((event: DragOverEvent) => {
    const data = event.active.data.current as DragData | undefined;
    if (data?.source !== 'panel') return;
    // Keep the last target when the pointer is between cards, so the gap does not flicker
    if (event.over) setPanelDropTargetId(String(event.over.id));
  }, []);

  // ── Drag end ─────────────────────────────────────────────────────────────────
  const handleDragEnd = useCallback((event: DragEndEvent) => {
    setActiveDrag(null);
    setPanelDropTargetId(null);

    const { active, over } = event;
    if (!over) return;

    const data = active.data.current as DragData | undefined;
    if (!data) return;

    const overId = String(over.id);
    const activeId = String(active.id);

    // Panel → canvas drop
    if (data.source === 'panel') {
      const fieldType = PANEL_KEY_TO_FIELD_TYPE[data.fieldKey];
      if (!fieldType) return;
      // Dropped back onto the tool panel itself: cancel, nothing to add
      if (overId === TOOL_PANEL_DROP_ID) return;

      const newField = createField(fieldType);

      if (isGroupCanvas(overId)) {
        if (fieldType === 'group') return;
        const groupId = groupIdFromCanvas(overId);
        setActivePageFields((prev) =>
          prev.map((f) =>
            f.id === groupId
              ? { ...f, children: [...(f.children ?? []), newField] }
              : f,
          ),
        );
        return;
      }

      setActivePageFields((prev) => {
        const parentGroup = prev.find(
          (f) => f.type === 'group' && f.children?.some((c) => c.id === overId),
        );

        if (parentGroup) {
          if (fieldType === 'group') return prev;
          return prev.map((f) => {
            if (f.id !== parentGroup.id || !f.children) return f;
            const idx = f.children.findIndex((c) => c.id === overId);
            const next = [...f.children];
            next.splice(idx + 1, 0, newField);
            return { ...f, children: next };
          });
        }

        const overIndex = prev.findIndex((f) => f.id === overId);
        if (overIndex !== -1) {
          const next = [...prev];
          next.splice(overIndex + 1, 0, newField);
          return next;
        }

        return [...prev, newField];
      });
      return;
    }

    // Canvas → tool panel (delete)
    if (data.source === 'canvas' && overId === TOOL_PANEL_DROP_ID) {
      const location = findFieldLocation(activeFields, activeId);
      if (location) {
        queueDeletionUndo(location);
      }
      setActivePageFields((prev) => {
        if (prev.some((f) => f.id === activeId)) {
          return prev.filter((f) => f.id !== activeId);
        }
        return prev.map((f) => {
          if (f.type === 'group' && f.children?.some((c) => c.id === activeId)) {
            return { ...f, children: f.children.filter((c) => c.id !== activeId) };
          }
          return f;
        });
      });
      return;
    }

    // Canvas → canvas reorder
    if (data.source === 'canvas') {
      setActivePageFields((prev) => {
        const activeParent = prev.find(
          (f) => f.type === 'group' && f.children?.some((c) => c.id === activeId),
        );
        const overParent = prev.find(
          (f) => f.type === 'group' && f.children?.some((c) => c.id === overId),
        );

        if (activeParent && activeParent.id === overParent?.id) {
          return prev.map((f) => {
            if (f.id !== activeParent.id || !f.children) return f;
            const oldIdx = f.children.findIndex((c) => c.id === activeId);
            const newIdx = f.children.findIndex((c) => c.id === overId);
            if (oldIdx === -1 || newIdx === -1 || oldIdx === newIdx) return f;
            return { ...f, children: arrayMove(f.children, oldIdx, newIdx) };
          });
        }

        if (!activeParent && !overParent) {
          const oldIndex = prev.findIndex((f) => f.id === activeId);
          const newIndex = prev.findIndex((f) => f.id === overId);
          if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return prev;
          return arrayMove(prev, oldIndex, newIndex);
        }

        return prev;
      });
    }
  }, [activeFields, queueDeletionUndo, setActivePageFields]);

  // ── DragOverlay renderer ──────────────────────────────────────────────────────
  const renderOverlay = () => {
    if (!activeDrag) return null;

    if (activeDrag.source === 'panel') {
      return activeDrag.field ? (
        <CanvasFieldOverlay field={activeDrag.field} />
      ) : (
        <PanelDragChip label={activeDrag.label} />
      );
    }

    const topLevel = activeFields.find((f) => f.id === activeDrag.fieldId);
    if (topLevel) return <CanvasFieldOverlay field={topLevel} />;

    for (const f of activeFields) {
      if (f.type === 'group' && f.children) {
        const child = f.children.find((c) => c.id === activeDrag.fieldId);
        if (child) return <CanvasFieldOverlay field={child} />;
      }
    }

    return null;
  };

  // ── Save ─────────────────────────────────────────────────────────────────────
  const handleSave = useCallback(async () => {
    if (!formTitle.trim()) {
      setTitleError(`Укажите название ${entityName}`);
      return;
    }

    setTitleError(null);

    const conflict = allProblems.find((problem) => problem.blocking);
    if (conflict) {
      setSaveError(conflict.message);
      return;
    }

    const totalFields = pages.reduce((count, page) => {
      return count + page.fields.reduce((c, field) => {
        if (field.type === 'group') return c + (field.children?.length ?? 0);
        return c + 1;
      }, 0);
    }, 0);

    if (totalFields === 0) {
      setSaveError(isSurvey ? 'Добавьте хотя бы один вопрос.' : 'Добавьте хотя бы один элемент формы.');
      return;
    }

    setSaveError(null);
    setIsSaving(true);
    savingNavigation.current = true;
    try {
      const aiHistory = chatHistoryToKeep(aiEntries);
      await onSave(formTitle.trim(), pages, isSurvey ? methodology : undefined, aiHistory);
      if (aiHistoryStorageKey) {
        try { sessionStorage.setItem(aiHistoryStorageKey, JSON.stringify(aiHistory)); } catch { /* The survey is saved; only the chat is not kept. */ }
      }
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : `Не удалось сохранить ${isSurvey ? 'опрос' : 'форму'}.`,
      );
    } finally {
      savingNavigation.current = false;
      setIsSaving(false);
    }
  }, [formTitle, pages, onSave, isSurvey, methodology, entityName, aiEntries, aiHistoryStorageKey, allProblems]);

  // ── AI builder ───────────────────────────────────────────────────────────────
  const replaceFormState = useCallback(
    (nextTitle: string | null, nextPages: FormPageInstance[]) => {
      clearPendingDeletion();
      if (nextTitle !== null) {
        setFormTitle(nextTitle);
        if (nextTitle.trim()) setTitleError(null);
      }
      const safePages: FormPageInstance[] = nextPages.length
        ? nextPages
        : [{ id: crypto.randomUUID(), title: 'Страница 1', fields: [] }];
      setPages(safePages);
      setActivePageId((prevId) =>
        safePages.some((p) => p.id === prevId) ? prevId : safePages[0].id,
      );
      setSaveError(null);
    },
    [clearPendingDeletion],
  );

  const handleAddPage = () => {
    // Keep trailing endings available as forward targets for the new page.
    let insertAt = pages.length;
    while (insertAt > 0 && pages[insertAt - 1].ending) insertAt--;
    const newPage: FormPageInstance = {
      id: crypto.randomUUID(),
      title: `Страница ${insertAt + 1}`,
      fields: [],
    };
    setPages((prev) => [...prev.slice(0, insertAt), newPage, ...prev.slice(insertAt)]);
    setActivePageId(newPage.id);
  };

  const handleDeletePage = (pageId: string) => {
    if (pages.length <= 1) return;
    const index = pages.findIndex((p) => p.id === pageId);
    if (index === -1) return;
    // Jumps that led to the deleted page fall back to the default order
    const next = removePageReferences(
      pages.filter((p) => p.id !== pageId),
      pageId,
    );
    setPages(next);
    if (pageId === activePageId && next.length > 0) {
      const newIndex = index > 0 ? index - 1 : 0;
      setActivePageId(next[newIndex].id);
    }
  };

  const handleTabEdit = (targetKey: string, action: 'add' | 'remove') => {
    if (action === 'add') {
      handleAddPage();
      return;
    }
    if (action === 'remove') {
      if (pages.length <= 1) return;
      handleDeletePage(targetKey);
    }
  };

  const editorAi = (
    <AiFormBuilderPanel
      width={isMobile ? '100%' : 340}
      formTitle={formTitle}
      pages={pages}
      entries={aiEntries}
      onEntriesChange={setAiEntries}
      draft={aiDraft}
      onDraftChange={setAiDraft}
      onApply={replaceFormState}
      onRestore={(title, restoredPages, restoredMethodology) => {
        replaceFormState(title, restoredPages);
        if (isSurvey && restoredMethodology) setMethodology(restoredMethodology);
      }}
      onClose={() => setIsAiPanelOpen(false)}
      mode={mode}
      methodology={methodology}
      onMethodologyChange={setMethodology}
      autoPrompt={pendingAiPrompt}
      onAutoPromptSent={() => setPendingAiPrompt(undefined)}
    />
  );

  const aiLabel = IS_CLASSIC ? 'ИИ-конструктор' : isAiPanelOpen ? 'Скрыть ИИ' : 'Спросить ИИ';
  const backLabel = isSurvey ? (initialTitle ? 'Вернуться к опросу' : 'Назад') : 'Вернуться к списку форм';
  const EditorMain = IS_CLASSIC ? 'div' : ContentBlock;
  const aiBuilderButton = !isPreviewMode && (
    <AiButton
      icon={IS_CLASSIC ? <RobotOutlined /> : undefined}
      data-tour="ai-builder"
      aria-pressed={isAiPanelOpen}
      size={IS_CLASSIC ? undefined : 'small'}
      aria-label={aiLabel}
      title={isMobile ? aiLabel : undefined}
      type={IS_CLASSIC ? (isAiPanelOpen && !isMobile ? 'default' : 'text') : undefined}
      onClick={() => setIsAiPanelOpen((prev) => !prev)}
      disabled={isSaving}
    >
      {isMobile ? null : aiLabel}
    </AiButton>
  );

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={() => {
        setActiveDrag(null);
        setPanelDropTargetId(null);
      }}
    >
      <PanelDropTargetContext.Provider value={activeDrag?.source === 'panel' ? panelDropTargetId : null}>
      <div className={IS_CLASSIC ? undefined : 'survey-page research-workspace form-editor-layout'} style={IS_CLASSIC ? { display: 'contents' } : undefined}>
      <EditorMain
        className="app-form-editor"
        style={{
          display: 'flex',
          flex: 1,
          flexDirection: 'column',
          height: '100%',
          minHeight: 0,
          position: 'relative',
          background: 'var(--app-bg)',
          color: 'var(--app-text)',
        }}
      >
        {/* ── Page header ── */}
        {!IS_CLASSIC ? (
          <div className="form-editor__header">
            <ContentBlockHeader className="survey-page__header px-0 pb-0">
              <div className="research-workspace__heading research-workspace__heading--toolbar survey-page__container">
                {isPhone ? (
                  <IconButton size="sm" variant="outline" aria-label={backLabel} onClick={onBack}><ArrowLeft /></IconButton>
                ) : (
                  <Button size="small" onClick={onBack}>{backLabel}</Button>
                )}
                <div className="survey-page__actions">
                  {isSurvey && !isMobile && (initialTitle || isSaving || saveError) && (
                    <span role="status" className="research-save-status">
                      {isSaving ? 'Сохраняется…' : saveError ? 'Ошибка сохранения' : hasUnsavedChanges ? 'Не сохранено' : 'Сохранено'}
                    </span>
                  )}
                  {pendingDeletion && !isMobile && (
                    <IconButton size="sm" variant="outline" aria-label="Вернуть удалённый элемент"
                      title="Вернуть удалённый элемент" onClick={handleUndoDelete} disabled={isSaving}>
                      <Undo2 />
                    </IconButton>
                  )}
                  <IconButton size="sm" variant="outline" aria-label="Предпросмотр" title="Предпросмотр"
                    onClick={() => setIsPreviewMode(true)} disabled={isSaving}>
                    <Eye />
                  </IconButton>
                  {aiBuilderButton}
                  <Button type="primary" size="small" data-tour="save-survey" aria-label={saveButtonLabel}
                    loading={isSaving} onClick={handleSave} disabled={isSaving}>
                    {isSaving ? 'Сохранение…' : saveButtonLabel}
                  </Button>
                </div>
                <div className="research-workspace__title">
                  <HeaderTitleInput
                    borderless={borderlessTitle}
                    label={pageTitle}
                    placeholder={isSurvey ? 'Название опроса' : 'Название формы'}
                    value={formTitle}
                    error={titleError}
                    onChange={(next) => {
                      setFormTitle(next);
                      if (titleError && next.trim()) {
                        setTitleError(null);
                      }
                    }}
                  />
                  {titleBadge}
                </div>
              </div>
              {headerContent && (
                <div className="survey-page__container">
                  <div className="survey-page__tabs-row">{headerContent}</div>
                </div>
              )}
            </ContentBlockHeader>
          </div>
        ) : (
        <div
          style={{
            background: 'var(--app-surface)',
            padding: isMobile ? '8px 12px' : '12px 24px',
            // Classic: a line under the header. New design: no line, the tabs get room above (research-platform.css)
            // and below, like on the survey page
            ...(IS_CLASSIC ? { borderBottom: '1px solid var(--app-border-secondary)' } : null),
            flexShrink: 0,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <div
              style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 4 : 12, minWidth: 0 }}
            >
              <Button
                type="text"
                icon={<ArrowLeftOutlined />}
                aria-label={isSurvey ? 'Вернуться к списку опросов' : 'Вернуться к списку форм'}
                onClick={onBack}
              />
              {IS_CLASSIC ? (
                <h4
                  style={{
                    margin: 0,
                    minWidth: 0,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {pageTitle}
                </h4>
              ) : (
                <>
                  <HeaderTitleInput
                    borderless={borderlessTitle}
                    label={pageTitle}
                    placeholder={isSurvey ? 'Название опроса' : 'Название формы'}
                    value={formTitle}
                    error={titleError}
                    onChange={(next) => {
                      setFormTitle(next);
                      if (titleError && next.trim()) {
                        setTitleError(null);
                      }
                    }}
                  />
                  {titleBadge}
                </>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
              {isSurvey && !isMobile && <span role="status" className="research-save-status">{isSaving ? 'Сохраняется…' : saveError ? 'Ошибка сохранения' : hasUnsavedChanges ? 'Есть несохранённые изменения' : initialTitle ? 'Сохранено' : 'Ещё не сохранён'}</span>}
              {/* New design: preview and undo first, the AI button right before «Сохранить», as on the survey page;
                  the classic design keeps its order */}
              {IS_CLASSIC && aiBuilderButton}
              <IconDefaultButton
                size="middle"
                icon={<EyeOutlined />}
                aria-label="Предпросмотр"
                onClick={() => setIsPreviewMode(true)}
                disabled={isSaving}
              />
              {pendingDeletion && !isMobile && (
                <Button
                  type="text"
                  onClick={handleUndoDelete}
                  disabled={isSaving}
                >
                  Вернуть удаленный элемент
                </Button>
              )}
              {!IS_CLASSIC && aiBuilderButton}
              <Button
                type="primary"
                data-tour="save-survey"
                aria-label={saveButtonLabel}
                aria-busy={isSaving}
                onClick={handleSave}
                disabled={isSaving}
              >
                {isSaving ? 'Сохранение...' : saveButtonLabel}
              </Button>
            </div>
          </div>
          {headerContent}
        </div>
        )}

        {saveError && (
          <Alert
            type="error"
            message={saveError}
            closable
            onClose={() => setSaveError(null)}
            style={{ marginBottom: 0 }}
          />
        )}

        {/* ── Content area: builder or inline preview ──
            New design: the same container as the header (form-editor__body), so the panel and the canvas
            share the left and right edges of the title, the tabs and the actions */}
        <div
          className={IS_CLASSIC ? undefined : 'form-editor__body'}
          style={{
            display: 'flex',
            flexDirection: isMobile ? 'column' : 'row',
            flex: 1,
            minHeight: 0,
            overflow: 'hidden',
          }}
        >
          {
            <>
              {/* Left — Tool Panel (also a drop zone); on a phone it is a bottom sheet instead */}
              {!isMobile && (
                <ToolPanelDropZone
                  isCanvasDragging={isCanvasDragging}
                  width={toolboxWidth}
                  onResizeStart={handleToolboxResizeStart}
                >
                  <ToolPanel
                    isCompact={toolboxWidth < 320}
                    onFieldAdd={addFieldFromPanel}
                    allowTextBlock={isSurvey}
                  />
                </ToolPanelDropZone>
              )}

              {/* Right — Form Builder canvas: a dotted work area under the question cards */}
              <div
                className="form-builder-canvas"
                style={{
                  flex: 1,
                  minHeight: 0,
                  minWidth: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  // Only the colour: the dot grid is a background image from .form-builder-canvas
                  backgroundColor: CANVAS_BACKGROUND,
                  color: 'var(--app-text)',
                  // New design: a dim rounded panel with the page tabs inside, kept off the bottom edge of the
                  // window like the body of the survey page (its sides are the fields of the container)
                  ...(IS_CLASSIC
                    ? { height: '100%' }
                    : { borderRadius: 'var(--app-radius-md)', marginBottom: isMobile ? 12 : 24, overflow: 'hidden' }),
                }}
              >
                {/* Fixed header: title + page tabs (classic: on the surface of the other panels) */}
                <div
                  style={{
                    background: IS_CLASSIC ? 'var(--app-surface)' : 'transparent',
                    padding: IS_CLASSIC ? (isMobile ? '12px 0 0' : '20px 0 0') : '8px 0 0',
                    flexShrink: 0,
                    // New design: the same scrollbar room as the fields below, so the tabs stand over their left edge
                    ...(IS_CLASSIC ? null : { overflow: 'hidden', scrollbarGutter: 'stable both-edges' }),
                  }}
                >
                {IS_CLASSIC && (
                  <>
                    <div style={{ padding: isMobile ? '0 12px' : '0 20px' }}>
                      <FormTitleInput
                        placeholder={isSurvey ? 'Название опроса' : 'Название формы'}
                        value={formTitle}
                        onChange={(next) => {
                          setFormTitle(next);
                          if (titleError && next.trim()) {
                            setTitleError(null);
                          }
                        }}
                        error={titleError}
                      />
                    </div>
                    <div style={{ marginBottom: 16 }} />
                  </>
                )}

                {/* ── Page tabs (antd editable tabs: keyboard navigation, overflow scroll, close) ── */}
                <Tabs
                  type="editable-card"
                  className="form-editor__pages"
                  hideAdd={!IS_CLASSIC}
                  tabBarExtraContent={IS_CLASSIC ? undefined : (
                    <IconButton type="button" variant="text" size="sm" className="ms-2"
                      aria-label="Добавить страницу" title="Добавить страницу" onClick={handleAddPage}>
                      <Plus aria-hidden="true" />
                    </IconButton>
                  )}
                  size={isMobile ? 'middle' : 'small'}
                  activeKey={activePageId ?? undefined}
                  onChange={setActivePageId}
                  onEdit={(targetKey, action) => {
                    if (action === 'add') {
                      handleAddPage();
                    } else if (typeof targetKey === 'string') {
                      setDeletePageId(targetKey);
                    }
                  }}
                  tabBarStyle={{ margin: 0, padding: IS_CLASSIC ? (isMobile ? '0 12px' : '0 20px') : isMobile ? '0 4px' : '0 8px' }}
                  items={pages.map((page, index) => ({
                    key: page.id,
                    label: (
                      <span>
                        {isSurvey && page.ending ? `Завершение · ${index + 1}` : `Страница ${index + 1}`}
                        {problemPages.has(index) && (
                          <span
                            aria-label="Есть проблемы с переходами"
                            style={{ color: 'var(--app-warning, #faad14)', marginInlineStart: 4 }}
                          >
                            ●
                          </span>
                        )}
                      </span>
                    ),
                    closable: pages.length > 1,
                  }))}
                />
                </div>

                {/* Only the fields scroll */}
                <div
                  ref={canvasRef}
                  style={{
                    flex: 1,
                    minHeight: 0,
                    // New design: the scrollbar room is always kept, on both sides, so the fields stay even and do not
                    // jump when the list grows
                    padding: IS_CLASSIC ? (isMobile ? 12 : 20) : isMobile ? 12 : 20,
                    ...(IS_CLASSIC ? null : { scrollbarGutter: 'stable both-edges' }),
                    overflowY: 'auto',
                    overflowX: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                {isSurvey && (
                  <PageLogicBar
                    pages={pages}
                    pageIndex={activePageIndex}
                    problems={pageProblems}
                    onChange={handleActivePageChange}
                  />
                )}
                <SurveyLogicContext.Provider value={surveyLogic}>
                <FormCanvas
                  fields={activeFields}
                  onFieldChange={handleFieldChange}
                  onFieldDelete={handleFieldDelete}
                  onGroupChildChange={handleGroupChildChange}
                  onGroupChildDelete={handleGroupChildDelete}
                  onFieldMoveUp={handleFieldMoveUp}
                  onFieldMoveDown={handleFieldMoveDown}
                  onAddToGroup={
                    isMobile
                      ? (groupId) => {
                          setToolboxGroupId(groupId);
                          setIsToolboxOpen(true);
                        }
                      : undefined
                  }
                />
                </SurveyLogicContext.Provider>
                </div>
              </div>

              {/* Phone: the toolbox lives in a bottom sheet opened from this bar */}
              {isMobile && (
                <div
                  style={{
                    flexShrink: 0,
                    // New design: the side fields come from the container (form-editor__body)
                    padding: IS_CLASSIC ? '8px 12px calc(8px + env(safe-area-inset-bottom))' : '8px 0 calc(8px + env(safe-area-inset-bottom))',
                    background: 'var(--app-surface)',
                    borderTop: IS_CLASSIC ? '1px solid var(--app-border-secondary)' : undefined,
                  }}
                >
                  <Button
                    block
                    size={IS_CLASSIC ? 'large' : 'middle'}
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => {
                      setToolboxGroupId(null);
                      setIsToolboxOpen(true);
                    }}
                  >
                    Добавить {isSurvey ? 'вопрос' : 'поле'}
                  </Button>
                </div>
              )}

              {IS_CLASSIC && isAiPanelOpen && !isMobile && editorAi}
            </>
          }
        </div>
      </EditorMain>
      {!IS_CLASSIC && isAiPanelOpen && !isMobile && editorAi}
      </div>

      <Modal
        open={isPreviewMode}
        onCancel={() => setIsPreviewMode(false)}
        title="Предпросмотр"
        footer={null}
        width={800}
        destroyOnHidden
        styles={{ body: { padding: 0 } }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', height: '70vh' }}>
          <InlinePreview formTitle={formTitle} pages={pages} compact={isMobile} />
        </div>
      </Modal>

      <DragOverlay dropAnimation={null}>{renderOverlay()}</DragOverlay>

      {isMobile && (
        <>
          <BottomDrawer
            open={isToolboxOpen}
            placement="bottom"
            height="80%"
            title={
              toolboxGroupId
                ? 'Добавить в группу'
                : isSurvey
                  ? 'Добавить вопрос'
                  : 'Добавить поле'
            }
            onClose={() => {
              setIsToolboxOpen(false);
              setToolboxGroupId(null);
            }}
            styles={{ body: { padding: 0 } }}
          >
            <ToolPanel tapToAdd onFieldAdd={addFieldFromPanel} allowTextBlock={isSurvey} />
          </BottomDrawer>

          <Drawer
            open={isAiPanelOpen}
            size="100%"
            closable={false}
            onClose={() => setIsAiPanelOpen(false)}
            bodyStyle={{ padding: 0 }}
          >
            {editorAi}
          </Drawer>
        </>
      )}

      {/* ── Delete page confirmation modal ── */}
      <Modal
        open={!!deletePageId}
        title="Удалить страницу"
        okText="Удалить"
        cancelText="Отменить"
        okButtonProps={{ danger: true }}
        onCancel={() => setDeletePageId(null)}
        onOk={() => {
          if (deletePageId) handleTabEdit(deletePageId, 'remove');
          setDeletePageId(null);
        }}
      >
        <p style={{ marginBottom: 16 }}>
          Вы уверены, что хотите удалить страницу? Это действие нельзя отменить.
        </p>
      </Modal>
      </PanelDropTargetContext.Provider>
    </DndContext>
  );
};
