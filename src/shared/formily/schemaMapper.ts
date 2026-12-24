import { isDivider } from '../types/form-builder.types';
import type { ISchema } from '@formily/json-schema';
import type {
  FieldOption,
  FormFieldInstance,
  FormFieldType,
  FormPageInstance,
} from '../types/form-builder.types';
import { hasOtherOption } from '../utils/choiceField.utils';
import { REQUIRED_CHOICE_MESSAGE } from '../constants/formValidation';
import {
  validateDateValue,
  validateEmailValue,
  validateFullNameValue,
  validateLongTextValue,
  validateNumberValue,
  validateShortTextValue,
  validateYesNoValue,
} from '../utils/fieldValueValidation';
import { isFormilyFieldTypeSupported } from './supportedTypes';

const DEFAULT_OPTIONS: FieldOption[] = [
  { id: crypto.randomUUID(), label: 'Вариант 1' },
  { id: crypto.randomUUID(), label: 'Вариант 2' },
];

const YES_NO_OPTIONS: FieldOption[] = [
  { id: 'yes', label: 'Да' },
  { id: 'no', label: 'Нет' },
];

const baseFieldSchema = (field: FormFieldInstance): ISchema => ({
  type: 'string',
  title: field.label,
  description: field.description || undefined,
  required: field.required || undefined,
  'x-decorator': 'FormItem',
  'x-decorator-props': {
    asterisk: field.required,
    labelWrap: true,
    colon: false,
    wrapperWrap: true,
  },
});

const optionsEnumSchema = (options: FieldOption[]) => ({
  enum: options.map((opt) => ({ label: opt.label, value: opt.id })),
});

const fieldValidator = (
  validate: (value: unknown, required: boolean) => string | null,
  required: boolean,
) => ({
  validator: (value: unknown) => validate(value, required) ?? '',
});

const fieldToSchemaProperty = (field: FormFieldInstance): ISchema | null => {
  if (!isFormilyFieldTypeSupported(field.type)) return null;

  const base = baseFieldSchema(field);

  switch (field.type) {
    case 'shortText':
      return {
        ...base,
        'x-component': 'Input',
        'x-component-props': {
          placeholder: 'Введите ответ',
        },
        'x-validator': fieldValidator(validateShortTextValue, field.required),
      };

    case 'fullName':
      return {
        ...base,
        'x-component': 'Input',
        'x-component-props': {
          placeholder: 'Полное имя',
        },
        'x-validator': fieldValidator(validateFullNameValue, field.required),
      };

    case 'phone':
      return {
        ...base,
        'x-component': 'FormilyPhoneInput',
        'x-component-props': {
          fieldMeta: field,
        },
      };

    case 'email':
      return {
        ...base,
        'x-component': 'Input',
        'x-component-props': {
          placeholder: undefined,
          type: 'email',
        },
        'x-validator': fieldValidator(validateEmailValue, field.required),
      };

    case 'longText':
      return {
        ...base,
        'x-component': 'Input.TextArea',
        'x-component-props': {
          placeholder: 'Напишите ваш ответ',
          rows: 3,
        },
        'x-validator': fieldValidator(validateLongTextValue, field.required),
      };

    case 'number':
      return {
        ...base,
        'x-component': 'Input',
        'x-component-props': {
          placeholder: 'Введите число',
          type: 'number',
        },
        'x-validator': fieldValidator(validateNumberValue, field.required),
      };

    case 'dropdown': {
      const options = field.options ?? DEFAULT_OPTIONS;
      if (hasOtherOption(options)) {
        return {
          ...base,
          'x-component': 'FormilyDropdownChoice',
          'x-component-props': { fieldMeta: field },
          'x-decorator': undefined,
        };
      }
      return {
        ...base,
        ...optionsEnumSchema(options),
        'x-component': 'Select',
        'x-validator': field.required ? { required: true, message: REQUIRED_CHOICE_MESSAGE } : undefined,
        'x-component-props': {
          placeholder: 'Выберите вариант',
          allowClear: true,
        },
      } as ISchema;
    }

    case 'radio': {
      return {
        ...base,
        'x-component': 'FormilyRadioChoice',
        'x-component-props': { fieldMeta: { ...field, options: field.options ?? DEFAULT_OPTIONS } },
        'x-decorator': undefined,
      };
    }

    case 'checkbox': {
      return {
        ...base,
        type: 'array',
        'x-component': 'FormilyCheckboxChoice',
        'x-component-props': { fieldMeta: { ...field, options: field.options ?? DEFAULT_OPTIONS } },
        'x-decorator': undefined,
      };
    }

    case 'yesNo':
      return {
        ...base,
        ...optionsEnumSchema(YES_NO_OPTIONS),
        'x-component': 'Radio.Group',
        'x-component-props': { className: 'app-yes-no' },
        'x-validator': fieldValidator(validateYesNoValue, field.required),
      } as ISchema;

    case 'date':
      return {
        ...base,
        'x-component': 'DatePicker',
        'x-component-props': {
          format: 'YYYY-MM-DD',
          style: { width: '100%' },
        },
        'x-validator': fieldValidator(validateDateValue, field.required),
      };

    case 'time':
      return {
        ...base,
        'x-component': 'TimePicker',
        'x-component-props': {
          format: 'HH:mm',
          style: { width: '100%' },
        },
        'x-validator': fieldValidator(validateDateValue, field.required),
      };

    case 'dateTime':
      return {
        ...base,
        'x-component': 'DatePicker',
        'x-component-props': {
          showTime: true,
          format: 'YYYY-MM-DD HH:mm',
          style: { width: '100%' },
        },
        'x-validator': fieldValidator(validateDateValue, field.required),
      };

    case 'address':
      return {
        ...base,
        'x-component': 'FormilyAddressInput',
        'x-component-props': {
          fieldMeta: field,
        },
      };

    case 'location':
      return {
        ...base,
        'x-component': 'FormilyLocationInput',
        'x-component-props': {
          fieldMeta: field,
        },
      };

    case 'address_country_city':
      return {
        ...base,
        'x-component': 'FormilyCountryCityInput',
        'x-component-props': {
          fieldMeta: field,
        },
      };

    case 'rating':
      return {
        ...base,
        type: 'number',
        'x-component': 'FormilyRatingInput',
        'x-component-props': {
          fieldMeta: field,
        },
      };

    case 'file_vector':
    case 'file_image':
    case 'file_document':
      return {
        ...base,
        type: 'array',
        'x-component': 'FormilyFileUpload',
        'x-component-props': {
          fieldType: field.type,
          label: field.label,
          description: field.description,
          required: field.required,
        },
      };

    default:
      return {
        ...base,
        'x-component': 'Input',
      };
  }
};

const appendFieldsToProperties = (
  fields: FormFieldInstance[],
  properties: Record<string, ISchema>,
): void => {
  for (const field of fields) {
    if (field.type === 'group') {
      // Void fields group the controls visually without nesting the submitted values.
      const children: Record<string, ISchema> = {};
      appendFieldsToProperties(field.children ?? [], children);
      // Old surveys can reuse a container ID. Keep both sets of child questions.
      const baseKey = `__group_${field.id}`;
      let key = baseKey;
      for (let i = 2; key in properties; i++) key = `${baseKey}_${i}`;
      properties[key] = {
        type: 'void',
        'x-component': 'FormGroup',
        properties: children,
        'x-component-props': {
          title: field.label,
          description: field.description || undefined,
        },
      };
      continue;
    }

    if (field.type === 'textBlock') {
      if (isDivider(field)) continue;
      // Static content: no value, so it never enters the form values
      properties[`__text_${field.id}`] = {
        type: 'void',
        'x-component': 'FormTextBlock',
        'x-component-props': {
          title: field.label || undefined,
          text: field.description || undefined,
        },
      };
      continue;
    }

    const schema = fieldToSchemaProperty(field);
    if (schema) {
      properties[field.id] = schema;
    }
  }
};

/** Converts SVOD pages to a Formily ISchema for runtime rendering */
export const pagesToFormilySchema = (pages: FormPageInstance[]): ISchema => {
  const properties: Record<string, ISchema> = {};

  for (const page of pages) {
    if (pages.length > 1) {
      properties[`__page_${page.id}`] = {
        type: 'void',
        'x-component': 'FormGroupTitle',
        'x-component-props': {
          title: page.title,
        },
      };
    }
    appendFieldsToProperties(page.fields, properties);
  }

  return {
    type: 'object',
    properties,
  };
};

/** Schema for a single page (multi-page wizard) */
export const pageToFormilySchema = (page: FormPageInstance): ISchema => {
  const properties: Record<string, ISchema> = {};
  appendFieldsToProperties(page.fields, properties);
  return { type: 'object', properties };
};

const componentToFieldType = (component: string, schema: ISchema): FormFieldType => {
  if (component === 'Input.TextArea') return 'longText';
  if (component === 'Select') return 'dropdown';
  if (component === 'Checkbox.Group') return 'checkbox';
  if (component === 'Radio.Group') {
    const enumValues = Array.isArray(schema.enum) ? schema.enum.map(String) : [];
    if (enumValues.includes('yes') && enumValues.includes('no')) return 'yesNo';
    return 'radio';
  }
  if (component === 'DatePicker') {
    const props = schema['x-component-props'] as Record<string, unknown> | undefined;
    if (props?.showTime) return 'dateTime';
    return 'date';
  }
  if (component === 'TimePicker') return 'time';
  if (component === 'FormilyAddressInput') return 'address';
  if (component === 'FormilyLocationInput') return 'location';
  if (component === 'FormilyCountryCityInput') return 'address_country_city';
  if (component === 'FormilyRatingInput') return 'rating';
  if (component === 'FormilyFileUpload') {
    const props = schema['x-component-props'] as { fieldType?: FormFieldType } | undefined;
    return props?.fieldType ?? 'file_document';
  }
  if (component === 'FormilyPhoneInput') return 'phone';
  if (component === 'Input') {
    const props = schema['x-component-props'] as { type?: string } | undefined;
    if (props?.type === 'number') return 'number';
    if (props?.type === 'email') return 'email';
    if (props?.type === 'tel') return 'phone';
  }
  return 'shortText';
};

const schemaPropertyToField = (
  fieldId: string,
  schema: ISchema,
): FormFieldInstance | null => {
  const component = schema['x-component'];
  if (typeof component !== 'string') return null;
  if (component === 'FormGroupTitle') return null;

  const type = componentToFieldType(component, schema);
  const enumValues = Array.isArray(schema.enum) ? schema.enum : undefined;
  const rawEnumNames = (schema as ISchema & { enumNames?: unknown }).enumNames;
  const enumNames = Array.isArray(rawEnumNames) ? rawEnumNames.map(String) : undefined;

  const options: FieldOption[] | undefined =
    enumValues && enumNames
      ? enumValues.map((id, index) => ({
          id: String(id),
          label: enumNames[index] ?? String(id),
        }))
      : undefined;

  const componentProps = schema['x-component-props'] as
    | { fieldMeta?: FormFieldInstance }
    | undefined;

  return {
    id: fieldId,
    type,
    label: typeof schema.title === 'string' ? schema.title : 'Поле',
    description: typeof schema.description === 'string' ? schema.description : '',
    required: Boolean(schema.required),
    options,
    config: componentProps?.fieldMeta?.config,
  };
};

/** Converts Formily ISchema back to SVOD pages (round-trip helper) */
export const formilySchemaToPages = (
  schema: ISchema,
  pageId?: string,
): FormPageInstance[] => {
  const properties = schema.properties;
  if (!properties || typeof properties !== 'object') {
    return [{ id: pageId ?? crypto.randomUUID(), title: 'Страница 1', fields: [] }];
  }

  const fields: FormFieldInstance[] = [];
  for (const [fieldId, fieldSchema] of Object.entries(properties)) {
    if (fieldId.startsWith('__page_')) continue;
    if (fieldId.startsWith('__text_')) continue;
    if (typeof fieldSchema !== 'object' || fieldSchema === null) continue;
    if (fieldId.startsWith('__group_')) {
      const group = fieldSchema as ISchema;
      if (group['x-component'] !== 'FormGroup') continue;
      const { title, description } = group['x-component-props'] ?? {};
      fields.push({
        id: fieldId.slice('__group_'.length), type: 'group', required: false,
        label: title ?? '', description: description ?? '',
        children: formilySchemaToPages(group, fieldId)[0].fields,
      });
      continue;
    }
    const field = schemaPropertyToField(fieldId, fieldSchema as ISchema);
    if (field) fields.push(field);
  }

  return [
    {
      id: pageId ?? crypto.randomUUID(),
      title: 'Страница 1',
      fields,
    },
  ];
};
