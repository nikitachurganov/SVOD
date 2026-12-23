import { FieldDescription } from '../form-fill/SurveyText';
import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { AutoGrowInput } from '@/shared/ui/form-builder/AutoGrowInput';
import { Tag } from '@/components/ui/tag';
import { statusTone } from '@/shared/ui/statusTone';
import { Radio } from '@/components/ui/fields/choices';
import { OptionsSelect as Select } from '@/shared/ui/OptionsSelect';
import { InputNumber } from '@/components/ui/fields/text';
import { isDivider, needsGroupDivider } from '../../types/form-builder.types';
import { FormGroupTitle } from '../../formily/components/FormGroupTitle';
import { FormTextBlock } from '../../formily/components/FormTextBlock';
import { FileInput } from '@/components/ui/fields/upload';
import { DatePicker, TimePicker } from '@/components/ui/pickers';
import { toast } from 'sonner';
import { AppModal as Modal } from '@/shared/ui/AppModal';
import { AppButton as Button } from '@/shared/ui/AppButton';
import dayjs from 'dayjs';
import type { FormFieldInstance } from '../../types/form-builder.types';
import { useFormStore } from '../../hooks/useFormStore';
import { useFormCtx } from '../../hooks/useFormCtx';
import { FormProvider } from '../../hooks/FormProvider';
import type { Rule } from '../../hooks/formStore.types';
import { REQUIRED_FIELD_MESSAGE } from '../../constants/formValidation';
import {
  validateCheckboxChoiceValue,
  validateDateValue,
  validateEmailValue,
  validateFullNameValue,
  validateLongTextValue,
  validateNumberValue,
  validatePhoneValue,
  validateRadioChoiceValue,
  validateShortTextValue,
  validateYesNoValue,
} from '../../utils/fieldValueValidation';
import { validateFieldFile } from '../../utils/fileFieldValidation';
import { getFileAccept, getFileUploadPrompt } from '../../utils/fileUpload.utils';
import {
  getOtherOption,
  hasOtherOption,
  parseRadioValue,
} from '../../utils/choiceField.utils';
import { AddressField } from './AddressField';
import { CountryCityField } from './CountryCityField';
import { LocationField } from './LocationField';
import { RatingField } from './RatingField';
import { FieldLabel } from './FieldLabel';
import { CheckboxChoiceField, RadioChoiceField } from './ChoiceFieldInputs';
import { PhoneInput } from '../../ui/PhoneInput';


// ─── Props ────────────────────────────────────────────────────────────────────

interface FormPreviewModalProps {
  open: boolean;
  onClose: () => void;
  formTitle: string;
  fields: FormFieldInstance[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

// ─── FileUploadField ──────────────────────────────────────────────────────────

interface FileUploadFieldProps {
  field: FormFieldInstance;
}

const FileUploadField = ({ field }: FileUploadFieldProps) => {
  const { registerField, unregisterField, values, errors, setFieldValue } = useFormCtx();

  useEffect(() => {
    const rules: Rule[] = field.required
      ? [
          {
            validator: (_: unknown, value: unknown) =>
              value && Array.isArray(value) && value.length > 0
                ? Promise.resolve()
                : Promise.reject(new Error('Загрузите файл')),
          },
        ]
      : [];
    registerField(field.id, rules);
    return () => unregisterField(field.id);
  }, [field.id, field.required, registerField, unregisterField]);

  const files = (values[field.id] as File[]) ?? [];
  const error = errors[field.id];

  return (
    <div style={{ marginBottom: 'var(--respondent-question-margin, var(--space-24px))' }}>
      {field.label && <FieldLabel label={field.label} required={field.required} question />}
      <FieldDescription text={field.description} />
      <FileInput
        accept={getFileAccept(field.type).join(',')}
        files={files}
        onFiles={batch => {
          const accepted = batch.filter(file => {
            const message = validateFieldFile(file, field.type);
            if (message) toast.error(message);
            return !message;
          });
          if (accepted.length) setFieldValue(field.id, [...files, ...accepted]);
        }}
        onRemove={index => setFieldValue(field.id, files.filter((_, i) => i !== index))}
      >
        <span>{getFileUploadPrompt(field.type)}</span>
      </FileInput>
      {error && (
        <div style={{ color: 'var(--app-text-error)', fontSize: '0.75rem', marginTop: 'var(--space-4px)' }}>
          {error}
        </div>
      )}
    </div>
  );
};

export const PreviewFields = ({ fields }: { fields: FormFieldInstance[] }) => (
  <div className="app-response-fields">
    {fields.map((field, index) => (
      <div key={field.id} className="app-response-field-entry">
        <PreviewField field={field} />
        {needsGroupDivider(fields, index) && <FormTextBlock divider />}
      </div>
    ))}
  </div>
);

interface PreviewFieldProps {
  field: FormFieldInstance;
}

export const PreviewField = ({ field }: PreviewFieldProps) => {
  const { registerField, unregisterField, values, errors, setFieldValue } = useFormCtx();

  // ── Group: titled section with nested fields ────────────────────────────
  if (field.type === 'group') {
    return (
      <section className="app-response-field-group">
        <FormGroupTitle title={field.label} description={field.description} />
        <PreviewFields fields={field.children ?? []} />
      </section>
    );
  }
  if (field.type === 'textBlock') {
    return <FormTextBlock title={field.label} text={field.description} divider={isDivider(field)} />;
  }

  // ── Address ─────────────────────────────────────────────────────────────
  if (field.type === 'address') {
    return <AddressField field={field} />;
  }

  // ── Country & city ──────────────────────────────────────────────────────
  if (field.type === 'address_country_city') {
    return <CountryCityField field={field} />;
  }

  // ── Location ────────────────────────────────────────────────────────────
  if (field.type === 'location') {
    return <LocationField field={field} />;
  }

  // ── Rating ──────────────────────────────────────────────────────────────
  if (field.type === 'rating') {
    return <RatingField field={field} />;
  }

  // ── File upload ─────────────────────────────────────────────────────────
  if (
    field.type === 'file_vector' ||
    field.type === 'file_image' ||
    field.type === 'file_document'
  ) {
    return <FileUploadField field={field} />;
  }

  // ── Standard fields ─────────────────────────────────────────────────────

  // eslint-disable-next-line react-hooks/rules-of-hooks
  useEffect(() => {
    const makeValidator =
      (validate: (value: unknown) => string | null) =>
      (_: unknown, fieldValue: unknown) => {
        const error = validate(fieldValue);
        return error ? Promise.reject(new Error(error)) : Promise.resolve();
      };

    let rules: Rule[] = [];

    switch (field.type) {
      case 'phone':
        rules = [
          {
            validator: makeValidator((fieldValue) =>
              validatePhoneValue(fieldValue, field.required),
            ),
          },
        ];
        break;
      case 'fullName':
        rules = [
          {
            validator: makeValidator((fieldValue) =>
              validateFullNameValue(fieldValue, field.required),
            ),
          },
        ];
        break;
      case 'yesNo':
        rules = [
          {
            validator: makeValidator((fieldValue) =>
              validateYesNoValue(fieldValue, field.required),
            ),
          },
        ];
        break;
      case 'radio':
      case 'dropdown':
        rules = [
          {
            validator: makeValidator((fieldValue) =>
              validateRadioChoiceValue(fieldValue, field.options, field.required),
            ),
          },
        ];
        break;
      case 'checkbox':
        rules = [
          {
            validator: makeValidator((fieldValue) =>
              validateCheckboxChoiceValue(fieldValue, field.options, field.required),
            ),
          },
        ];
        break;
      case 'email':
        rules = [
          {
            validator: makeValidator((fieldValue) =>
              validateEmailValue(fieldValue, field.required),
            ),
          },
        ];
        break;
      case 'shortText':
        rules = [
          {
            validator: makeValidator((fieldValue) =>
              validateShortTextValue(fieldValue, field.required),
            ),
          },
        ];
        break;
      case 'longText':
        rules = [
          {
            validator: makeValidator((fieldValue) =>
              validateLongTextValue(fieldValue, field.required),
            ),
          },
        ];
        break;
      case 'number':
        rules = [
          {
            validator: makeValidator((fieldValue) =>
              validateNumberValue(fieldValue, field.required),
            ),
          },
        ];
        break;
      case 'date':
      case 'dateTime':
      case 'time':
        rules = [
          {
            validator: makeValidator((fieldValue) =>
              validateDateValue(fieldValue, field.required),
            ),
          },
        ];
        break;
      default:
        if (field.required) {
          rules = [{ required: true, message: REQUIRED_FIELD_MESSAGE }];
        }
    }

    registerField(field.id, rules);
    return () => unregisterField(field.id);
  }, [field.id, field.required, field.type, field.options, registerField, unregisterField]);

  const value = values[field.id];
  const error = errors[field.id];

  const renderControl = () => {
    switch (field.type) {
      case 'shortText':
        return (
          <>
            <Input
              id={`field-${field.id}`}
              placeholder={undefined}
              value={(value as string) ?? ''}
              onChange={(e) => setFieldValue(field.id, e.target.value)}
              aria-invalid={Boolean(error)}
            />
            {error && (
              <div style={{ color: 'var(--app-text-error)', fontSize: '0.75rem', marginTop: 'var(--space-4px)' }}>
                {error}
              </div>
            )}
          </>
        );

      case 'longText':
        return (
          <>
            <AutoGrowInput multiline background="white"
              id={`field-${field.id}`}
              fixedRows={3}
              placeholder={undefined}
              value={(value as string) ?? ''}
              onChange={(text) => setFieldValue(field.id, text)}
              aria-invalid={Boolean(error)}
            />
            {error && (
              <div style={{ color: 'var(--app-text-error)', fontSize: '0.75rem', marginTop: 'var(--space-4px)' }}>
                {error}
              </div>
            )}
          </>
        );

      case 'radio':
        return (
          <RadioChoiceField
            options={field.options?.length ? field.options : [{ id: '__1', label: 'Вариант 1' }]}
            value={value}
            onChange={(next) => setFieldValue(field.id, next)}
            error={error === 'Укажите свой вариант' ? undefined : error}
            otherError={error === 'Укажите свой вариант' ? error : undefined}
          />
        );

      case 'checkbox':
        return (
          <CheckboxChoiceField
            options={field.options?.length ? field.options : [{ id: '__1', label: 'Вариант 1' }]}
            value={value}
            onChange={(next) => setFieldValue(field.id, next)}
            error={error === 'Укажите свой вариант' ? undefined : error}
            otherError={error === 'Укажите свой вариант' ? error : undefined}
          />
        );

      case 'dropdown': {
        const dropdownOptions = field.options ?? [];
        const parsed = parseRadioValue(value);
        const otherOption = getOtherOption(dropdownOptions);
        const showOtherInput = Boolean(otherOption && parsed.selected === otherOption.id);

        return (
          <>
            <Select
              id={`field-${field.id}`}
              placeholder="Выберите вариант"
              value={parsed.selected || undefined}
              onClear={() => { setFieldValue(field.id, hasOtherOption(dropdownOptions) ? { selected: '', otherText: '' } : ''); }}
              onChange={(sel) => {
                if (hasOtherOption(dropdownOptions)) {
                  setFieldValue(field.id, {
                    selected: sel,
                    otherText: sel === otherOption?.id ? parsed.otherText : undefined,
                  });
                  return;
                }
                setFieldValue(field.id, sel);
              }}
              aria-invalid={Boolean(error)}
              options={dropdownOptions.map((opt) => ({ label: opt.label, value: opt.id }))}
              style={{ width: '100%' }}
            />
            {showOtherInput && (
              <Input
                placeholder="Укажите свой вариант"
                value={parsed.otherText}
                onChange={(e) =>
                  otherOption &&
                  setFieldValue(field.id, { selected: otherOption.id, otherText: e.target.value })
                }
                style={{ marginTop: 'var(--space-8px)' }}
              />
            )}
            {error && (
              <div style={{ color: 'var(--app-text-error)', fontSize: '0.75rem', marginTop: 'var(--space-4px)' }}>
                {error}
              </div>
            )}
          </>
        );
      }

      case 'yesNo':
        return (
          <>
            <Radio.Group className="app-yes-no" aria-label={field.label}
              value={value as string | undefined}
              onChange={event => setFieldValue(field.id, event.target.value)}>
              <Radio value="yes">Да</Radio>
              <Radio value="no">Нет</Radio>
            </Radio.Group>
            {error && (
              <div style={{ color: 'var(--app-text-error)', fontSize: '0.75rem', marginTop: 'var(--space-4px)' }}>
                {error}
              </div>
            )}
          </>
        );

      case 'number':
        return (
          <>
            <InputNumber
              id={`field-${field.id}`}
              controls="buttons"
              placeholder="Введите число"
              value={String(value ?? '')}
              onRawChange={text => setFieldValue(field.id, text)}
              aria-invalid={Boolean(error)}
            />
            {error && (
              <div style={{ color: 'var(--app-text-error)', fontSize: '0.75rem', marginTop: 'var(--space-4px)' }}>
                {error}
              </div>
            )}
          </>
        );

      case 'fullName':
        return (
          <>
            <Input
              id={`field-${field.id}`}
              placeholder={'Полное имя'}
              value={(value as string) ?? ''}
              onChange={(e) => setFieldValue(field.id, e.target.value)}
              aria-invalid={Boolean(error)}
            />
            {error && (
              <div style={{ color: 'var(--app-text-error)', fontSize: '0.75rem', marginTop: 'var(--space-4px)' }}>
                {error}
              </div>
            )}
          </>
        );

      case 'phone':
        return (
          <>
            <PhoneInput
              id={`field-${field.id}`}
              value={(value as string) ?? ''}
              onChange={(next) => setFieldValue(field.id, next)}
              status={error ? 'error' : undefined}
            />
            {error && (
              <div style={{ color: 'var(--app-text-error)', fontSize: '0.75rem', marginTop: 'var(--space-4px)' }}>
                {error}
              </div>
            )}
          </>
        );

      case 'email':
        return (
          <>
            <Input
              id={`field-${field.id}`}
              type="email"
              placeholder={'example@mail.com'}
              value={(value as string) ?? ''}
              onChange={(e) => setFieldValue(field.id, e.target.value)}
              aria-invalid={Boolean(error)}
            />
            {error && (
              <div style={{ color: 'var(--app-text-error)', fontSize: '0.75rem', marginTop: 'var(--space-4px)' }}>
                {error}
              </div>
            )}
          </>
        );

      case 'dateTime':
        return (
          <>
            <DatePicker
              id={`field-${field.id}`}
              showTime
              placeholder="ДД.ММ.ГГГГ"
              value={value ? dayjs(value as Date) : null}
              onChange={(date) => setFieldValue(field.id, date?.toDate() ?? null)}
              status={error ? 'error' : undefined}
              style={{ width: '100%' }}
            />
            {error && (
              <div style={{ color: 'var(--app-text-error)', fontSize: '0.75rem', marginTop: 'var(--space-4px)' }}>
                {error}
              </div>
            )}
          </>
        );

      case 'date':
        return (
          <>
            <DatePicker
              id={`field-${field.id}`}
              placeholder="ДД.ММ.ГГГГ"
              value={value ? dayjs(value as Date) : null}
              onChange={(date) => setFieldValue(field.id, date?.toDate() ?? null)}
              status={error ? 'error' : undefined}
              style={{ width: '100%' }}
            />
            {error && (
              <div style={{ color: 'var(--app-text-error)', fontSize: '0.75rem', marginTop: 'var(--space-4px)' }}>
                {error}
              </div>
            )}
          </>
        );

      case 'time':
        return (
          <>
            <TimePicker
              id={`field-${field.id}`}
              format="HH:mm"
              placeholder="Время"
              value={value ? dayjs(value as string, 'HH:mm') : null}
              onChange={(time) => setFieldValue(field.id, time?.format('HH:mm') ?? '')}
              status={error ? 'error' : undefined}
              style={{ width: '100%' }}
            />
            {error && (
              <div style={{ color: 'var(--app-text-error)', fontSize: '0.75rem', marginTop: 'var(--space-4px)' }}>
                {error}
              </div>
            )}
          </>
        );

      default:
        return (
          <Input
            id={`field-${field.id}`}
            value={(value as string) ?? ''}
            onChange={(e) => setFieldValue(field.id, e.target.value)}
          />
        );
    }
  };

  const hasLabelledControl = [
    'shortText',
    'longText',
    'number',
    'fullName',
    'phone',
    'email',
    'dropdown',
    'dateTime',
    'date',
    'time',
  ].includes(field.type);
  // Choice fields print their own error next to the options
  const hasInlineError = hasLabelledControl || ['radio', 'checkbox', 'yesNo'].includes(field.type);

  const controlId = `field-${field.id}`;
  const labelAssociatesControl = hasLabelledControl;

  return (
    <div style={{ marginBottom: 'var(--respondent-question-margin, var(--space-24px))' }}>
      {field.label && (
        <FieldLabel
          question
          label={field.label}
          required={field.required}
          htmlFor={labelAssociatesControl ? controlId : undefined}
        />
      )}
      <FieldDescription text={field.description} />
      {renderControl()}
      {error && !hasInlineError && (
        <div style={{ color: 'var(--app-text-error)', fontSize: '0.75rem', marginTop: 'var(--space-4px)' }}>
          {error}
        </div>
      )}
    </div>
  );
};

// ─── Modal ────────────────────────────────────────────────────────────────────

export const FormPreviewModal = ({
  open,
  onClose,
  formTitle,
  fields,
}: FormPreviewModalProps) => {
  const store = useFormStore();
  const { resetFields } = store;
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      resetFields();
    }
  }, [open, resetFields]);

  const handleClose = () => {
    resetFields();
    onClose();
  };

  const handleMockSubmit = async () => {
    try {
      await store.validateFields();
      setIsSubmitting(true);
      await new Promise<void>((resolve) => setTimeout(resolve, 500));
      resetFields();
    } catch {
      // Validation errors are shown inline
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasFields = fields.length > 0;

  return (
    <Modal
      open={open}
      onCancel={handleClose}
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-8px)' }}>
          Предпросмотр формы
          <Tag tone={statusTone("blue")} style={{ fontWeight: 400, fontSize: 'var(--text-xs)' }}>
            Только просмотр
          </Tag>
        </div>
      }
      footer={null}
      width={800}
    >
      {/* Form header */}
      <div
        style={{
          borderBottom: '1px solid var(--app-border)',
          paddingBottom: 'var(--space-16px)',
          marginBottom: 'var(--space-24px)',
          paddingTop: 'var(--space-8px)',
        }}
      >
        <h4 style={{ margin: 0 }}>
          {formTitle || (
            <span style={{ color: 'var(--app-text-secondary)', fontStyle: 'italic', fontWeight: 'normal' }}>
              Название не задано
            </span>
          )}
        </h4>
      </div>

      {/* Fields */}
      {hasFields ? (
        <FormProvider store={store}>
          <PreviewFields fields={fields} />

          <hr style={{ border: 'none', borderTop: '1px solid var(--app-border)', marginTop: 'var(--space-8px)' }} />

          <Button
            type="primary"
            onClick={handleMockSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Отправка...' : 'Отправить'}
          </Button>
        </FormProvider>
      ) : (
        <div style={{ textAlign: 'center', padding: '48px 0' }}>
          <span style={{ color: 'var(--app-text-secondary)' }}>
            В форму не добавлено ни одного поля.
          </span>
        </div>
      )}
    </Modal>
  );
};
