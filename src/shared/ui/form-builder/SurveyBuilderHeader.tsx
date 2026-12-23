import type { ReactNode, Ref } from 'react';
import { ArrowLeft, Eye, Pencil, Share2, Undo2 } from 'lucide-react';
import { IconButton } from '@/components/ui/icon-button';
import { AppButton as Button } from '../AppButton';

/** A hidden copy of the title sizes the editable area as the text wraps. */
const HeaderTitleInput = ({
  value,
  onChange,
  error,
  placeholder,
  label,
  maxLength = 200,
  readOnly,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  placeholder: string;
  label: string;
  maxLength?: number;
  readOnly?: boolean;
}) => (
  <div className="form-editor__title">
    <div className="form-editor__title-box" data-value={value || placeholder}>
      {/* A textarea, so a long name wraps like the title of the survey page instead of being cut */}
      <textarea
        className="form-editor__title-input"
        cols={1}
        rows={1}
        value={value}
        placeholder={placeholder}
        aria-label={label}
        aria-invalid={error ? true : undefined}
        maxLength={maxLength}
        readOnly={readOnly}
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

type CommonProps = {
  title: string;
  badge?: ReactNode;
  backLabel: string;
  onBack: () => void;
  onPreview?: () => void;
  aiAction?: ReactNode;
  compact: boolean;
};

type ReadProps = {
  mode: 'read';
  loading?: boolean;
  headingRef?: Ref<HTMLDivElement>;
  metadata?: ReactNode;
  extraAction?: ReactNode;
  onShare?: () => void;
  onEdit?: () => void;
  editDisabled?: boolean;
  editTitle?: string;
};

type EditorProps = {
  mode: 'create' | 'edit';
  onUndo?: () => void;
  saveLabel?: string;
  saving?: boolean;
  saveDisabled?: boolean;
  saveStatus?: string;
} & (
  | { loading: true; mode: 'edit'; titleSkeleton?: ReactNode }
  | {
      loading?: false;
      titleLabel: string;
      titleMaxLength?: number;
      titleReadOnly?: boolean;
      placeholder?: string;
      titleError?: string | null;
      onTitleChange: (value: string) => void;
      onSave: () => void;
    }
);

export type SurveyBuilderHeaderProps = CommonProps & (ReadProps | EditorProps);

export function SurveyBuilderHeader(props: SurveyBuilderHeaderProps) {
  const { mode, title, badge, backLabel, onBack, onPreview, aiAction, compact } = props;
  const saving = mode !== 'read' && props.saving;
  const loading = props.loading;
  return (
    <div
      ref={mode === 'read' ? props.headingRef : undefined}
      className="research-workspace__heading research-workspace__heading--toolbar survey-page__container"
    >
      {compact && mode !== 'read' ? (
        <IconButton size="sm" variant="outline" aria-label={backLabel} onClick={onBack}><ArrowLeft /></IconButton>
      ) : (
        <Button type="outline" size="small" onClick={onBack}>{backLabel}</Button>
      )}
      <div className="survey-page__actions">
        {mode === 'read' ? props.extraAction : (
          <>
            {props.saveStatus && <span role="status" className="research-save-status">{props.saveStatus}</span>}
            {props.onUndo && (
              <IconButton size="sm" variant="outline" aria-label="Вернуть удалённый элемент"
                title="Вернуть удалённый элемент" onClick={props.onUndo} disabled={saving || loading}>
                <Undo2 />
              </IconButton>
            )}
          </>
        )}
        {(onPreview || (mode === 'edit' && loading)) && (
          <IconButton size="sm" variant="outline" aria-label="Предпросмотр" title="Предпросмотр"
            onClick={onPreview} disabled={saving || loading}>
            <Eye aria-hidden="true" />
          </IconButton>
        )}
        {mode === 'read' && props.onShare && (
          <IconButton size="sm" variant="outline" aria-label="Поделиться" title="Поделиться"
            data-tour="share-survey" disabled={loading} onClick={props.onShare}><Share2 aria-hidden="true" /></IconButton>
        )}
        {aiAction}
        {mode === 'read' ? props.onEdit && (
          <Button type="primary" size="small" icon={<Pencil aria-hidden="true" />}
            disabled={loading || props.editDisabled} aria-label={compact ? 'Редактировать' : undefined}
            title={props.editTitle ?? (compact ? 'Редактировать' : undefined)} onClick={props.onEdit}>
            {compact ? null : 'Редактировать'}
          </Button>
        ) : (
          <Button type="primary" size="small" data-tour="save-survey" aria-label={props.saveLabel ?? 'Сохранить'}
            loading={saving} onClick={props.loading ? undefined : props.onSave} disabled={saving || loading || props.saveDisabled}>
            {saving ? 'Сохранение…' : props.saveLabel ?? 'Сохранить'}
          </Button>
        )}
      </div>
      <div className="research-workspace__title">
        {mode === 'edit' && props.loading ? (props.titleSkeleton ?? <h1>{title}</h1>) : mode === 'read' ? <h1>{title}</h1> : (
          <HeaderTitleInput label={props.titleLabel}
            maxLength={props.titleMaxLength} readOnly={props.titleReadOnly}
            placeholder={props.placeholder ?? 'Название опроса'} value={title}
            error={props.titleError} onChange={props.onTitleChange} />
        )}
        {badge}
      </div>
      {mode === 'read' && props.metadata}
    </div>
  );
}
