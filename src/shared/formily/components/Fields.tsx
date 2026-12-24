import { FieldDescription } from '../../ui/form-fill/SurveyText';
import type { ComponentProps, ReactNode } from 'react';
import { observer, useField } from '@formily/react';
import type { Field } from '@formily/core';
import dayjs from 'dayjs';
import { Input as Text } from '@/components/ui/input';
import { InputNumber, TextArea } from '@/components/ui/fields/text';
import { Checkbox, Radio as Choice } from '@/components/ui/fields/choices';
import { OptionsSelect as List } from '@/shared/ui/OptionsSelect';
import { DatePicker as DateControl, TimePicker as TimeControl } from '@/components/ui/pickers';
import { FieldLabel } from '../../ui/form-builder/FieldLabel';

function useBinding() {
  const field = useField<Field>();
  const id = 'field-' + field.path.toString();
  return {
    field,
    props: {
      id,
      disabled: field.disabled || field.readOnly,
      'aria-label': typeof field.title === 'string' ? field.title : undefined,
      'aria-required': field.required,
      'aria-invalid': Boolean(field.selfErrors.length),
      'aria-describedby': field.selfErrors.length ? id + '-error' : undefined,
    },
  };
}

export const FormItem = observer(({ children }: { children?: ReactNode }) => {
  const { field, props } = useBinding();
  // Composite fields already own their question label and validation message.
  if (['FormilyAddressInput', 'FormilyLocationInput', 'FormilyCountryCityInput', 'FormilyFileUpload'].includes(String(field.componentType))) {
    return <>{children}</>;
  }
  return <div className="sv-form-item">
    {field.title && <FieldLabel question label={String(field.title)} required={field.required} htmlFor={props.id} />}
    {typeof field.description === 'string' && <FieldDescription text={field.description} />}
    {children}
    {field.selfErrors[0] && <div role="alert" id={props.id + '-error'} className="sv-form-error">{field.selfErrors[0]}</div>}
  </div>;
});

const ShortText = observer(({ type, placeholder }: ComponentProps<typeof Text>) => {
  const { field, props } = useBinding();
  if (type === 'number') {
    return <InputNumber {...props} controls="buttons" placeholder={placeholder} value={field.value ?? ''}
      onRawChange={text => field.onInput(text)} onBlur={() => field.onBlur()} />;
  }
  return <Text {...props} type={type} placeholder={placeholder} value={field.value ?? ''}
    onChange={event => field.onInput(event.target.value)} onBlur={() => field.onBlur()} />;
});

const LongText = observer(({ rows, placeholder }: ComponentProps<typeof TextArea>) => {
  const { field, props } = useBinding();
  return <TextArea {...props} data-field-background="white" rows={rows} placeholder={placeholder} value={field.value ?? ''}
    onChange={event => field.onInput(event.target.value)} onBlur={() => field.onBlur()} />;
});

export const Input = Object.assign(ShortText, { TextArea: LongText });

export const Select = observer(({ placeholder }: { placeholder?: string }) => {
  const { field, props } = useBinding();
  return <List {...props} placeholder={placeholder} options={field.dataSource?.map(({ label, value, disabled }) => ({ label, value, disabled }))} value={field.value}
    onChange={value => field.onInput(value)} onClear={() => field.onInput('')} />;
});

const Group = observer(({ className }: { className?: string }) => {
  const { field, props } = useBinding();
  return <Choice.Group {...props} className={className} options={field.dataSource?.map(({ label, value, disabled }) => ({ label, value, disabled }))} value={field.value}
    onChange={event => field.onInput(event.target.value)} />;
});

export const Radio = Object.assign((props: ComponentProps<typeof Choice>) => <Choice {...props} />, { Group });
export { Checkbox };

function calendar(time: boolean) {
  const Picker = time ? TimeControl : DateControl;
  return observer(({ format, showTime, style }: ComponentProps<typeof DateControl>) => {
    const { field, props } = useBinding();
    const storage = format ?? (time ? 'HH:mm' : 'YYYY-MM-DD');
    const date = field.value ? dayjs(field.value, storage, true) : null;
    return <Picker {...props} style={style} showTime={showTime} value={date?.isValid() ? date : null}
      onChange={next => field.onInput(next?.format(storage) ?? null)} />;
  });
}

export const DatePicker = calendar(false);
export const TimePicker = calendar(true);

