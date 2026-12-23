import { Input } from '@/components/ui/input';
import { AutoGrowInput } from '@/shared/ui/form-builder/AutoGrowInput';
import { OptionsSelect } from '@/shared/ui/OptionsSelect';
import { Radio, Rate, Slider } from '@/components/ui/fields/choices';
import { FileInput } from '@/components/ui/fields/upload';
import { DatePicker, TimePicker } from '@/components/ui/pickers';
import { FieldOptionsEditor } from './FieldOptionsEditor';
import {
  FIELD_TYPE_LABELS,
  type FieldOption,
  type FormFieldInstance,
} from '../../types/form-builder.types';


interface FieldPreviewProps {
  field: FormFieldInstance;
  onOptionsChange: (options: FieldOption[]) => void;
}

/**
 * Renders the interactive preview / editor for a field block on the canvas.
 * Options-based types (radio, checkbox, dropdown) render an editable options list.
 * All other types render a disabled, non-interactive component.
 * Groups are rendered by GroupBlock and return null here.
 */
export const FieldPreview = ({ field, onOptionsChange }: FieldPreviewProps) => {
  const prefix = `preview-${field.id}`;

  switch (field.type) {
    case 'shortText':
      return (
        <Input
          id={`${prefix}-short`}
          disabled
          placeholder="Короткий текст"
          value=""
        />
      );

    case 'longText':
      return (
        <AutoGrowInput multiline background="white"
          id={`${prefix}-long`}
          disabled
          placeholder="Длинный текст"
          fixedRows={2}
          value="" onChange={() => {}}
        />
      );

    case 'radio':
    case 'checkbox':
      return field.options ? (
        <FieldOptionsEditor
          fieldType={field.type}
          options={field.options}
          onChange={onOptionsChange}
        />
      ) : null;

    case 'dropdown':
      return (
        <>
          <OptionsSelect
            id={`${prefix}-dropdown`}
            disabled
            placeholder="Выпадающий список"
            options={field.options?.map((opt) => ({ value: opt.id, label: opt.label })) ?? []}
            style={{ width: '100%', marginBottom: 'var(--space-12px)' }}
          />
          {field.options && (
            <FieldOptionsEditor
              fieldType="dropdown"
              options={field.options}
              onChange={onOptionsChange}
            />
          )}
        </>
      );

    case 'yesNo':
      return (
        <Radio.Group name={`${prefix}-yesno`} disabled value="">
          <Radio value="yes">Да</Radio>
          <Radio value="no">Нет</Radio>
        </Radio.Group>
      );

    case 'number':
      return (
        <Input
          id={`${prefix}-number`}
          disabled
          type="number"
          placeholder="Число"
          value=""
        />
      );

    case 'fullName':
      return (
        <Input
          id={`${prefix}-fullname`}
          disabled
          placeholder="Полное имя"
          value=""
        />
      );

    case 'phone':
      return (
        <Input
          id={`${prefix}-phone`}
          disabled
          type="tel"
          placeholder="+7 (___) ___-__-__"
          value=""
        />
      );

    case 'email':
      return (
        <Input
          id={`${prefix}-email`}
          disabled
          type="email"
          placeholder="example@mail.com"
          value=""
        />
      );

    case 'dateTime':
      return (
        <DatePicker
          id={`${prefix}-datetime`}
          showTime
          disabled
          placeholder="Дата и время"
          style={{ width: '100%' }}
        />
      );

    case 'date':
      return (
        <DatePicker
          id={`${prefix}-date`}
          disabled
          placeholder="Дата"
          style={{ width: '100%' }}
        />
      );

    case 'time':
      return (
        <TimePicker
          id={`${prefix}-time`}
          disabled
          placeholder="Время"
          style={{ width: '100%' }}
        />
      );

    case 'group':
    case 'textBlock':
      return null;

    case 'file_vector':
    case 'file_image':
    case 'file_document':
      return (
        <FileInput disabled style={{ pointerEvents: 'none' as const }}>
          <p style={{ margin: 0 }}>{FIELD_TYPE_LABELS[field.type]}</p>
        </FileInput>
      );

    case 'address':
      return (
        <Input
          id={`${prefix}-address`}
          disabled
          placeholder="Начните вводить адрес..."
          value=""
        />
      );

    case 'location':
      return (
        <OptionsSelect
          id={`${prefix}-location`}
          disabled
          placeholder="Страна и город"
          style={{ width: '100%' }}
        />
      );

    case 'rating':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8px)' }}>
          <Rate disabled count={5} />
          <Slider disabled min={1} max={5} />
        </div>
      );
  }
};
