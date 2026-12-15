import { useState } from 'react';
import { Switch } from 'antd';
import { IS_CLASSIC } from '@/shared/config/design';
import { AppModal as Modal } from '@/shared/ui/AppModal';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { DragHandle } from './DragHandle';
import { AutoGrowInput } from './AutoGrowInput';
import { FieldPreview } from './FieldPreview';
import { FieldTypeSettings } from './FieldTypeSettings';
import { FieldMoveControls } from './FieldMoveControls';
import { FieldJumpsEditor } from './FieldJumpsEditor';
import type { FieldOption, FormFieldInstance } from '../../types/form-builder.types';
import { CANVAS_CARD_BACKGROUND, CANVAS_CARD_BORDER } from './canvasStyle';

interface FieldBlockProps {
  field: FormFieldInstance;
  onChange: (changes: Partial<FormFieldInstance>) => void;
  onDelete: () => void;
  dragHandleProps: React.HTMLAttributes<HTMLDivElement>;
  isDraggingOverlay?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}

export const FieldBlock = ({
  field,
  onChange,
  onDelete,
  dragHandleProps,
  isDraggingOverlay = false,
  canMoveUp = false,
  canMoveDown = false,
  onMoveUp,
  onMoveDown,
}: FieldBlockProps) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const isMobile = useMediaQuery('(max-width: 1055px)');

  const handleOptionsChange = (options: FieldOption[]) => {
    onChange({ options });
  };

  // «Текст без вопроса»: a heading and free text, nothing to answer
  const isTextBlock = field.type === 'textBlock';
  const requiredControl = !isTextBlock && (
    <label
      htmlFor={`required-${field.id}`}
      className={IS_CLASSIC ? 'flex flex-row-reverse items-center gap-2' : 'ms-auto flex items-center gap-2'}
      style={{ fontSize: 13 }}
    >
      Обязательное поле
      <Switch
        id={`required-${field.id}`}
        size="small"
        checked={field.required}
        onChange={(checked) => onChange({ required: checked })}
      />
    </label>
  );

  return (
    <div
      style={{
        // A filled card like the question rows of the survey page (classic: white framed card); lifted only while dragged
        background: CANVAS_CARD_BACKGROUND,
        border: `1px solid ${isDraggingOverlay ? 'var(--app-primary)' : CANVAS_CARD_BORDER}`,
        borderRadius: 'var(--app-radius-md)',
        boxShadow: isDraggingOverlay ? 'var(--app-elevation-2)' : 'none',
        overflow: 'hidden',
      }}
    >
      <DragHandle dragProps={dragHandleProps} />

      <div style={{ padding: '0px 16px 12px' }}>
        <div className="flex flex-wrap items-start gap-x-4 gap-y-1">
          <AutoGrowInput
            placeholder={isTextBlock ? 'Заголовок (необязательно)' : 'Напишите название'}
            value={field.label}
            onChange={(next) => onChange({ label: next })}
            style={{
              padding: '0 4px',
              fontSize: '1rem',
              fontWeight: 600,
              color: 'var(--app-text)',
              flex: '1 1 180px',
              minWidth: 0,
              marginBottom: 2,
              border: 'none',
              outline: 'none',
              background: 'transparent',
            }}
          />
          {!IS_CLASSIC && requiredControl}
        </div>

        <AutoGrowInput
          placeholder={isTextBlock ? 'Текст, который увидит респондент' : 'Напишите описание'}
          value={field.description}
          multiline={isTextBlock}
          onChange={(next) => onChange({ description: next })}
          style={{
            padding: '0 4px',
            fontSize: isTextBlock ? '0.875rem' : '0.75rem',
            color: 'var(--app-text-secondary)',
            width: '100%',
            marginBottom: 12,
            border: 'none',
            outline: 'none',
            background: 'transparent',
          }}
        />

        <FieldPreview field={field} onOptionsChange={handleOptionsChange} />
        <FieldTypeSettings field={field} onChange={onChange} />

        <hr
          style={{
            border: 'none',
            borderTop: '1px solid var(--app-border)',
            margin: '14px 0 10px',
          }}
        />

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            {onMoveUp && onMoveDown && (
              <FieldMoveControls
                canMoveUp={canMoveUp}
                canMoveDown={canMoveDown}
                onMoveUp={onMoveUp}
                onMoveDown={onMoveDown}
              />
            )}

            {IS_CLASSIC && requiredControl}
            {!isTextBlock && <FieldJumpsEditor field={field} onChange={onChange} />}
          </div>

          <Button
            type="text"
            danger
            size={isMobile ? 'middle' : 'small'}
            onClick={() => setConfirmDelete(true)}
          >
            Удалить поле
          </Button>
        </div>
      </div>

      <Modal
        open={confirmDelete}
        title="Удалить поле?"
        okText="Удалить"
        cancelText="Отмена"
        okButtonProps={{ danger: true }}
        onCancel={() => setConfirmDelete(false)}
        onOk={() => {
          onDelete();
          setConfirmDelete(false);
        }}
      />
    </div>
  );
};
