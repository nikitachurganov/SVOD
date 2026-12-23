import { Tag } from '@/components/ui/tag';
import { statusTone } from '@/shared/ui/statusTone';
import { AppPopconfirm } from '@/shared/ui/AppConfirm';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { DragHandle } from './DragHandle';
import { AutoGrowInput } from './AutoGrowInput';
import { DroppedFieldCard } from './DroppedFieldCard';
import {
  GROUP_CANVAS_PREFIX,
  type FormFieldInstance,
} from '../../types/form-builder.types';
import { FieldMoveControls } from './FieldMoveControls';

interface GroupBlockProps {
  field: FormFieldInstance;
  allFields: FormFieldInstance[];
  onChange: (changes: Partial<FormFieldInstance>) => void;
  onDelete: () => void;
  onChildChange: (childId: string, changes: Partial<FormFieldInstance>) => void;
  onChildDelete: (childId: string) => void;
  onMoveUp?: (fieldId: string) => void;
  onMoveDown?: (fieldId: string) => void;
  dragHandleProps: React.HTMLAttributes<HTMLDivElement>;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  /** Touch layout: there is no dragging into a group, so a button adds a child instead */
  onAddChild?: () => void;
}

export const GroupBlock = ({
  field,
  allFields,
  onChange,
  onDelete,
  onChildChange,
  onChildDelete,
  onMoveUp,
  onMoveDown,
  dragHandleProps,
  canMoveUp = false,
  canMoveDown = false,
  onAddChild,
}: GroupBlockProps) => {
  const children = field.children ?? [];

  const { setNodeRef, isOver } = useDroppable({
    id: `${GROUP_CANVAS_PREFIX}${field.id}`,
  });

  return (
    <div
      style={{
        background: 'var(--app-surface)',
        border: '1px solid var(--app-border-secondary)',
        borderRadius: 'var(--app-radius-md)',
        boxShadow: 'none',
        overflow: 'hidden',
      }}
    >
      <DragHandle dragProps={dragHandleProps} />

      <div style={{ padding: '0 var(--space-16px) var(--space-12px)' }}>
        <div style={{ marginBottom: 'var(--space-8px)' }}>
          <Tag tone={statusTone("blue")} style={{ userSelect: 'none' }}>
            Группа полей
          </Tag>
        </div>

        <AutoGrowInput
          placeholder="Название группы"
          value={field.label}
          onChange={(next) => onChange({ label: next })}
          style={{
            padding: '0 var(--space-4px)',
            fontFamily: 'var(--app-font-display)',
            fontSize: '1rem',
            fontWeight: 500,
            color: 'var(--app-text)',
            width: '100%',
            marginBottom: 'var(--space-8px)',
            border: 'none',
            outline: 'none',
            background: 'transparent',
          }}
        />

        <AutoGrowInput
          placeholder="Напишите описание"
          value={field.description}
          onChange={(next) => onChange({ description: next })}
          style={{
            padding: '0 var(--space-4px)',
            fontSize: '0.75rem',
            color: 'var(--app-text-secondary)',
            width: '100%',
            marginBottom: 'var(--space-12px)',
            border: 'none',
            outline: 'none',
            background: 'transparent',
          }}
        />

        <div
          ref={setNodeRef}
          style={{
            minHeight: 80,
            borderRadius: 'var(--app-radius-sm)',
            border: `2px dashed ${isOver ? 'var(--app-primary)' : 'var(--app-border)'}`,
            background: 'var(--secondary)',
            transition: 'border-color 250ms, background 250ms',
          }}
        >
          {children.length === 0 ? (
            <div
              style={{
                padding: 'var(--space-20px)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span style={{ color: 'var(--app-text-secondary)', fontSize: 'var(--text-xs)' }}>
                {onAddChild ? 'В группе пока нет полей' : 'Перетащите поле в группу'}
              </span>
            </div>
          ) : (
            <div
              style={{
                padding: 'var(--space-8px)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-8px)',
              }}
            >
              <SortableContext
                items={children.map((c) => c.id)}
                strategy={verticalListSortingStrategy}
              >
                {children.map((child) => (
                  <DroppedFieldCard
                    key={child.id}
                    field={child}
                    allFields={allFields}
                    parentGroupId={field.id}
                    onChange={(changes) => onChildChange(child.id, changes)}
                    onDelete={() => onChildDelete(child.id)}
                    onMoveUp={onMoveUp}
                    onMoveDown={onMoveDown}
                  />
                ))}
              </SortableContext>
            </div>
          )}
        </div>

        {onAddChild && (
          <Button block style={{ marginTop: 'var(--space-8px)' }} onClick={onAddChild}>
            Добавить поле в группу
          </Button>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 'var(--space-8px)',
            marginTop: 10,
          }}
        >
          {onMoveUp && onMoveDown ? (
            <FieldMoveControls
              canMoveUp={canMoveUp}
              canMoveDown={canMoveDown}
              onMoveUp={() => onMoveUp(field.id)}
              onMoveDown={() => onMoveDown(field.id)}
            />
          ) : (
            <span />
          )}
          <AppPopconfirm title="Удалить группу?" description="Поля внутри группы тоже будут удалены."
            okText="Удалить" okButtonProps={{ danger: true }} onConfirm={onDelete}>
            <Button type="text" danger size="small">Удалить группу</Button>
          </AppPopconfirm>
        </div>
      </div>

    </div>
  );
};
