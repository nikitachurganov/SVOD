import { useEffect } from 'react';
import { FileInput } from '@/components/ui/fields/upload';
import { toast } from 'sonner';
import { useField } from '@formily/react';
import type { Field } from '@formily/core';
import type { FormFieldType } from '../../types/form-builder.types';
import { validateFieldFile } from '../../utils/fileFieldValidation';
import { getFileAccept, getFileUploadPrompt } from '../../utils/fileUpload.utils';
import { FieldLabel } from '../../ui/form-builder/FieldLabel';
import { FieldDescription } from '../../ui/form-fill/SurveyText';

interface FormilyFileUploadProps {
  fieldType: FormFieldType;
  label?: string;
  description?: string;
  required?: boolean;
}

export const FormilyFileUpload = ({ fieldType, label, description, required }: FormilyFileUploadProps) => {
  const field = useField() as Field;
  const files = (field.value as File[] | undefined) ?? [];
  const error = field.selfErrors[0];

  useEffect(() => {
    field.setValidator((value: unknown) => {
      if (!required) return '';
      if (Array.isArray(value) && value.length > 0) return '';
      return 'Загрузите файл';
    });
  }, [field, required]);

  return (
    <div style={{ marginBottom: 'var(--respondent-question-margin, var(--space-24px))' }}>
      {label ? <FieldLabel label={label} required={required} question /> : null}
      <FieldDescription text={description} />
      <FileInput
        accept={getFileAccept(fieldType).join(',')}
        files={files}
        onFiles={batch => {
          const accepted = batch.filter(file => {
            const message = validateFieldFile(file, fieldType);
            if (message) toast.error(message);
            return !message;
          });
          if (accepted.length) field.onInput([...files, ...accepted]);
        }}
        onRemove={index => field.onInput(files.filter((_, i) => i !== index))}
      >
        <span>{getFileUploadPrompt(fieldType)}</span>
      </FileInput>
      {error ? (
        <div style={{ color: 'var(--app-text-error)', fontSize: '0.75rem', marginTop: 'var(--space-4px)' }}>
          {error}
        </div>
      ) : null}
    </div>
  );
};
