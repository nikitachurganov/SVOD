import { FieldDescription } from '../../ui/form-fill/SurveyText';
import { useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { OptionsSelect as Select } from '@/shared/ui/OptionsSelect';
import { useField } from '@formily/react';
import type { Field } from '@formily/core';
import type { FormFieldInstance } from '../../types/form-builder.types';
import {
  getOtherOption,
  hasOtherOption,
  parseRadioValue,
} from '../../utils/choiceField.utils';
import {
  validateCheckboxChoiceValue,
  validateRadioChoiceValue,
} from '../../utils/fieldValueValidation';
import { CheckboxChoiceField, RadioChoiceField } from '../../ui/form-builder/ChoiceFieldInputs';
import { FieldLabel } from '../../ui/form-builder/FieldLabel';

interface FormilyRadioChoiceProps {
  fieldMeta: FormFieldInstance;
}

export const FormilyRadioChoice = ({ fieldMeta }: FormilyRadioChoiceProps) => {
  const field = useField() as Field;
  const error = field.selfErrors[0];

  useEffect(() => {
    field.setValidator((value: unknown) =>
      validateRadioChoiceValue(value, fieldMeta.options, fieldMeta.required) ?? '',
    );
  }, [field, fieldMeta.options, fieldMeta.required]);

  return (
    <div style={{ marginBottom: 'var(--respondent-question-margin, var(--space-24px))' }}>
      {fieldMeta.label ? <FieldLabel label={fieldMeta.label} required={fieldMeta.required} question /> : null}
      <FieldDescription text={fieldMeta.description} />
      <RadioChoiceField
        options={fieldMeta.options ?? []}
        value={field.value}
        onChange={(value) => field.onInput(value)}
        error={error === 'Укажите свой вариант' ? undefined : error}
        otherError={error === 'Укажите свой вариант' ? error : undefined}
      />
    </div>
  );
};

interface FormilyCheckboxChoiceProps {
  fieldMeta: FormFieldInstance;
}

export const FormilyCheckboxChoice = ({ fieldMeta }: FormilyCheckboxChoiceProps) => {
  const field = useField() as Field;
  const error = field.selfErrors[0];

  useEffect(() => {
    field.setValidator((value: unknown) =>
      validateCheckboxChoiceValue(value, fieldMeta.options, fieldMeta.required) ?? '',
    );
  }, [field, fieldMeta.options, fieldMeta.required]);

  return (
    <div style={{ marginBottom: 'var(--respondent-question-margin, var(--space-24px))' }}>
      {fieldMeta.label ? <FieldLabel label={fieldMeta.label} required={fieldMeta.required} question /> : null}
      <FieldDescription text={fieldMeta.description} />
      <CheckboxChoiceField
        options={fieldMeta.options ?? []}
        value={field.value}
        onChange={(value) => field.onInput(value)}
        error={error === 'Укажите свой вариант' ? undefined : error}
        otherError={error === 'Укажите свой вариант' ? error : undefined}
      />
    </div>
  );
};

interface FormilyDropdownChoiceProps {
  fieldMeta: FormFieldInstance;
}

export const FormilyDropdownChoice = ({ fieldMeta }: FormilyDropdownChoiceProps) => {
  const field = useField() as Field;
  const error = field.selfErrors[0];
  const options = fieldMeta.options ?? [];
  const parsed = parseRadioValue(field.value);
  const otherOption = getOtherOption(options);
  const showOtherInput = Boolean(otherOption && parsed.selected === otherOption.id);

  useEffect(() => {
    field.setValidator((value: unknown) =>
      validateRadioChoiceValue(value, fieldMeta.options, fieldMeta.required) ?? '',
    );
  }, [field, fieldMeta.options, fieldMeta.required]);

  return (
    <div style={{ marginBottom: 'var(--respondent-question-margin, var(--space-24px))' }}>
      {fieldMeta.label ? <FieldLabel label={fieldMeta.label} required={fieldMeta.required} question /> : null}
      <FieldDescription text={fieldMeta.description} />
      <Select
        placeholder="Выберите вариант"
        value={parsed.selected || undefined}
        onClear={() => { field.onInput(hasOtherOption(options) ? { selected: '', otherText: '' } : ''); }}
        onChange={(sel) => {
          if (hasOtherOption(options)) {
            field.onInput({
              selected: sel,
              otherText: sel === otherOption?.id ? parsed.otherText : undefined,
            });
            return;
          }
          field.onInput(sel);
        }}
        options={options.map((opt) => ({ label: opt.label, value: opt.id }))}
        style={{ width: '100%' }}
        aria-label={fieldMeta.label}
        aria-invalid={Boolean(error)}
      />
      {showOtherInput && (
        <Input
          placeholder="Укажите свой вариант"
          value={parsed.otherText}
          onChange={(e) =>
            otherOption && field.onInput({ selected: otherOption.id, otherText: e.target.value })
          }
          style={{ marginTop: 'var(--space-8px)' }}
        />
      )}
      {error ? (
        <div style={{ color: 'var(--app-text-error)', fontSize: '0.75rem', marginTop: 'var(--space-4px)' }}>
          {error}
        </div>
      ) : null}
    </div>
  );
};
