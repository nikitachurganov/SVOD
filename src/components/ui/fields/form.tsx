import { cloneElement, createContext, isValidElement, useContext, useId, type CSSProperties, type ReactNode } from 'react';
import { Label } from '../label';
import FormEngine, { Field, useForm, useWatch, type FormProps } from '@rc-component/form';
import type { Rule } from '@rc-component/form/es/interface';
import type { FieldSize } from '@/shared/ui/fieldSize';

interface Layout {
  disabled?: boolean;
  size?: FieldSize;
  requiredMark?: boolean | 'optional';
}
const LayoutContext = createContext<Layout>({});

function FormRoot<T>({ disabled, size, requiredMark, layout: _layout, colon: _colon, className = '', ...props }:
  FormProps<T> & Layout & { layout?: 'vertical'; colon?: boolean }) {
  return (
    <LayoutContext.Provider value={{ disabled, size, requiredMark }}>
      <FormEngine<T> noValidate className={'sv-form ' + className} {...props} />
    </LayoutContext.Provider>
  );
}

interface ItemProps {
  name?: string;
  children?: ReactNode;
  label?: ReactNode;
  help?: ReactNode;
  extra?: ReactNode;
  htmlFor?: string;
  rules?: Rule[];
  dependencies?: string[];
  validateFirst?: boolean;
  validateStatus?: 'error' | 'validating';
  hasFeedback?: boolean;
  initialValue?: unknown;
  style?: CSSProperties;
  className?: string;
}

function Item({ name, label, children, htmlFor, extra, help, className = '', style, validateStatus, hasFeedback,
  rules, dependencies, initialValue, validateFirst }: ItemProps) {
  const { disabled, size, requiredMark } = useContext(LayoutContext);
  const generated = useId();
  const child = isValidElement<Record<string, unknown>>(children) ? children : null;
  const id = htmlFor ?? (child?.props.id as string | undefined) ?? generated;
  const required = rules?.some(rule => typeof rule !== 'function' && rule.required);
  const render = (control?: Record<string, unknown>, errors: string[] = [], validating = false) => {
    const message = help ?? errors[0];
    const invalid = validateStatus === 'error' || errors.length > 0;
    const describedBy = [child?.props['aria-describedby'], message && id + '-error', extra && id + '-extra'].filter(Boolean).join(' ');
    const bind = child && typeof child.type !== 'string' && typeof child.type !== 'symbol';
    return (
      <div className={'sv-form-item ' + className} style={style} data-invalid={invalid || undefined}>
        {label != null && <div className="sv-form-item-label"><Label className="block leading-normal" htmlFor={id}>{label}
          {required && requiredMark !== false && requiredMark !== 'optional' && <span aria-hidden> *</span>}
          {!required && requiredMark === 'optional' && <span> (необязательно)</span>}
        </Label></div>}
        {bind ? cloneElement(child, {
          id, ...control,
          ...(control && control.value === undefined && child.props.type !== 'radio' && { value: '' }),
          ...(disabled && { disabled: true }),
          ...(size && !child.props.size && { size }),
          ...(invalid && { 'aria-invalid': true }),
          ...(required && { 'aria-required': true }),
          ...(describedBy && { 'aria-describedby': describedBy }),
        }) : children}
        {hasFeedback && (validating || validateStatus === 'validating') && <small role="status">Проверяем…</small>}
        {message && <div id={id + '-error'} className="sv-form-error" role="alert">{message}</div>}
        {extra && <div id={id + '-extra'} className="sv-form-extra">{extra}</div>}
      </div>
    );
  };
  if (!name) return render();
  return <Field name={name} rules={rules} dependencies={dependencies} initialValue={initialValue} validateFirst={validateFirst}>
    {(control, meta) => render(control, meta.errors, meta.validating)}
  </Field>;
}

export const Form = Object.assign(FormRoot, { Item, useForm, useWatch });

