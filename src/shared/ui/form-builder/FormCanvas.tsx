import { useContext } from 'react';
import { useDroppable } from '@dnd-kit/core';
import {
  DROP_SLOT_STYLE,
  PANEL_DROP_PLACEHOLDER_HEIGHT,
  PanelDropTargetContext,
} from './panelDropTarget';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { DroppedFieldCard } from './DroppedFieldCard';
import type { FormFieldInstance } from '../../types/form-builder.types';
import { IS_CLASSIC } from '../../config/design';

export const CANVAS_DROPPABLE_ID = 'form-canvas' as const;

interface FormCanvasProps {
  fields: FormFieldInstance[];
  onFieldChange: (id: string, changes: Partial<FormFieldInstance>) => void;
  onFieldDelete: (id: string) => void;
  onGroupChildChange: (groupId: string, childId: string, changes: Partial<FormFieldInstance>) => void;
  onGroupChildDelete: (groupId: string, childId: string) => void;
  onFieldMoveUp: (fieldId: string) => void;
  onFieldMoveDown: (fieldId: string) => void;
  /** Touch layout: lets a group offer an "add field" button instead of drag-and-drop */
  onAddToGroup?: (groupId: string) => void;
}

export const FormCanvas = ({
  fields,
  onFieldChange,
  onFieldDelete,
  onGroupChildChange,
  onGroupChildDelete,
  onFieldMoveUp,
  onFieldMoveDown,
  onAddToGroup,
}: FormCanvasProps) => {
  const { setNodeRef, isOver } = useDroppable({ id: CANVAS_DROPPABLE_ID });
  const panelDropTargetId = useContext(PanelDropTargetContext);
  const isTouchLayout = Boolean(onAddToGroup);

  const isEmpty = fields.length === 0;

  return (
    <div
      ref={setNodeRef}
      style={{
        flex: 1,
        minHeight: 240,
        borderRadius: 'var(--app-radius-md)',
        border: isEmpty ? `2px dashed ${isOver ? 'var(--app-primary)' : 'var(--app-border)'}` : undefined,
        background: isEmpty ? 'var(--secondary)' : 'transparent',
        transition: 'border-color 250ms, background 250ms',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {isEmpty ? (
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span
            style={{
              color: 'var(--app-text-secondary)',
              fontSize: 13,
              padding: 'var(--space-16px)',
              textAlign: 'center',
            }}
          >
            {isTouchLayout
              ? 'Пока пусто. Нажмите «Добавить», чтобы создать первое поле'
              : 'Перетащите поле из панели или дважды кликните по элементу'}
          </span>
        </div>
      ) : (
        // New design: no side inset, so the cards share the edges of the page bar above and of the header actions
        <div style={{ padding: IS_CLASSIC ? '12px 12px 32px 12px' : undefined, display: 'flex', flexDirection: 'column', gap: 'var(--space-12px)' }}>
          <SortableContext
            items={fields.map((f) => f.id)}
            strategy={verticalListSortingStrategy}
          >
            {fields.map((field) => (
              <DroppedFieldCard
                key={field.id}
                field={field}
                allFields={fields}
                onChange={(changes) => onFieldChange(field.id, changes)}
                onDelete={() => onFieldDelete(field.id)}
                onChildChange={(childId, changes) =>
                  onGroupChildChange(field.id, childId, changes)
                }
                onChildDelete={(childId) => onGroupChildDelete(field.id, childId)}
                onMoveUp={onFieldMoveUp}
                onMoveDown={onFieldMoveDown}
                onAddChild={onAddToGroup ? () => onAddToGroup(field.id) : undefined}
              />
            ))}
          </SortableContext>
          {panelDropTargetId === CANVAS_DROPPABLE_ID && (
            <div
              aria-hidden
              style={{ ...DROP_SLOT_STYLE, height: PANEL_DROP_PLACEHOLDER_HEIGHT, flexShrink: 0 }}
            />
          )}
        </div>
      )}
    </div>
  );
};
