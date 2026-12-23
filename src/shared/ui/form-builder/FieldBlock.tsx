import { Switch } from '@/components/ui/fields/choices';
import { Trash2 } from 'lucide-react';
import { IconButton } from '@/components/ui/icon-button';
import { IS_CLASSIC } from '@/shared/config/design';
import { AppPopconfirm } from '@/shared/ui/AppConfirm';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { DragHandle } from './DragHandle';
import { FieldTextInputs } from './FieldTextInputs';
import { FieldPreview } from './FieldPreview';
import { FieldTypeSettings } from './FieldTypeSettings';
import { FieldMoveControls } from './FieldMoveControls';
import { FieldJumpsEditor } from './FieldJumpsEditor';
import { isDivider } from '../../types/form-builder.types';
import type { FieldOption, FormFieldInstance } from '../../types/form-builder.types';
import { canvasCardStyle, CANVAS_CARD_BORDER } from './canvasStyle';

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
  const isMobile = useMediaQuery('(max-width: 1055px)');

  const handleOptionsChange = (options: FieldOption[]) => {
    onChange({ options });
  };

  // «Текст без вопроса»: a heading and free text, nothing to answer
  const isTextBlock = field.type === 'textBlock';
  const showMoveControls = IS_CLASSIC || canMoveUp || canMoveDown;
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
        ...canvasCardStyle,
        border: `1px solid ${isDraggingOverlay ? 'var(--app-primary)' : CANVAS_CARD_BORDER}`,
        boxShadow: isDraggingOverlay ? 'var(--app-elevation-2)' : 'none',
        overflow: 'hidden',
      }}
    >
      <DragHandle dragProps={showMoveControls ? dragHandleProps : {
        ...dragHandleProps,
        className: '[@media(hover:hover)]:opacity-0 hover:opacity-100 focus-visible:opacity-100',
      }} />

      <div style={{ padding: '0px var(--space-16px) var(--space-12px)' }}>
        {isDivider(field) ? (
          <span className="text-sm text-muted-foreground">Разделитель</span>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap items-start gap-x-4 gap-y-1">
              <FieldTextInputs
                title={field.label}
                description={field.description}
                isTextBlock={isTextBlock}
                onTitleChange={(label) => onChange({ label })}
                onDescriptionChange={(description) => onChange({ description })}
              />
              {!IS_CLASSIC && requiredControl}
            </div>

            <FieldPreview field={field} onOptionsChange={handleOptionsChange} />
            <FieldTypeSettings field={field} onChange={onChange} />
          </>
        )}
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
            gap: 'var(--space-8px)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-8px)' }}>
            {onMoveUp && onMoveDown && showMoveControls && (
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

          <AppPopconfirm title="Удалить поле?" okText="Удалить" okButtonProps={{ danger: true }} onConfirm={onDelete}>
            {IS_CLASSIC ? (
              <Button type="text" danger size={isMobile ? 'middle' : 'small'}>Удалить поле</Button>
            ) : (
              <IconButton variant="ghost" size={isMobile ? 'md' : 'sm'}
                aria-label="Удалить поле" title="Удалить поле" className="text-[color:var(--app-error)]">
                <Trash2 aria-hidden="true" />
              </IconButton>
            )}
          </AppPopconfirm>
        </div>
      </div>

    </div>
  );
};
