import { InputGroup, InputGroupButton, InputGroupInput } from '@/components/ui/input-group';
import { IconButton } from '@/components/ui/icon-button';
import { useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, Eye, EyeOff, X } from 'lucide-react';
import { Input as PlainInput } from '../input';
import { cn } from '@/lib/utils';
import type { FieldSize } from '@/shared/ui/fieldSize';

type InputProps = Omit<ComponentProps<typeof PlainInput>, 'prefix'> & {
  prefix?: ReactNode;
  allowClear?: boolean;
  onClear?: () => void;
};

function TextField({ prefix, allowClear, onClear, className, size = 'middle', type, style, value, defaultValue, onChange, ...props }: InputProps) {
  const [draft, setDraft] = useState(defaultValue ?? '');
  const [visible, setVisible] = useState(false);
  const password = type === 'password';
  if (!prefix && !allowClear && !password) {
    return <PlainInput {...props} className={className} type={type} size={size} style={style} value={value}
      defaultValue={defaultValue} onChange={onChange} />;
  }
  return (
    <InputGroup className={className} data-size={size} style={style}>
      {prefix}
      <InputGroupInput {...props} type={password && visible ? 'text' : type} value={value ?? draft}
        onChange={e => { if (value === undefined) setDraft(e.target.value); onChange?.(e); }} />
      {allowClear && !!(value ?? draft) && !props.disabled && !props.readOnly && (
        <InputGroupButton aria-label="Очистить" onMouseDown={e => e.preventDefault()}
          onClick={event => {
            const field = event.currentTarget.parentElement?.querySelector('input');
            setDraft('');
            onClear?.();
            field?.focus();
          }}><X /></InputGroupButton>
      )}
      {password && <InputGroupButton aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}
        disabled={props.disabled} onMouseDown={e => e.preventDefault()} onClick={() => setVisible(!visible)}>
        {visible ? <EyeOff /> : <Eye />}
      </InputGroupButton>}
    </InputGroup>
  );
}

interface TextAreaProps extends ComponentProps<'textarea'> {
  autoSize?: { minRows: number; maxRows: number };
  showCount?: boolean;
  onPressEnter?: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
  variant?: 'borderless';
  size?: FieldSize;
}

export function TextArea({ autoSize, showCount, value, rows, maxLength, className, onPressEnter, variant, size, onChange, ...props }: TextAreaProps) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState('');
  const text = value ?? draft;
  const min = autoSize?.minRows;
  const max = autoSize?.maxRows;
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || !max || !min) return;
    const measure = () => {
      const css = getComputedStyle(node);
      const line = parseFloat(css.lineHeight) || parseFloat(css.fontSize) * 1.5;
      const padding = parseFloat(css.paddingTop) + parseFloat(css.paddingBottom);
      node.style.height = 'auto';
      const h = Math.min(max * line + padding, Math.max(min * line + padding, node.scrollHeight));
      node.style.height = h + node.offsetHeight - node.clientHeight + 'px';
      node.style.overflowY = node.scrollHeight > h ? 'auto' : 'hidden';
    };
    measure();
    let width = node.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width !== node.clientWidth) { width = node.clientWidth; measure(); }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [text, min, max]);

  const input = <textarea {...props} ref={ref} data-size={size} data-slot="textarea"
    className={cn('sv-textarea', !variant && 'sv-field', className)}
    maxLength={maxLength} value={text} rows={min ?? rows}
    onChange={e => { if (value === undefined) setDraft(e.target.value); onChange?.(e); }}
    onKeyDown={e => {
      props.onKeyDown?.(e);
      if (e.key === 'Enter' && !e.nativeEvent.isComposing) onPressEnter?.(e);
    }} />;
  return showCount ? <div className="sv-counted">{input}<small>{String(text).length} / {maxLength}</small></div> : input;
}

export const Input = Object.assign(TextField, {
  Password: (props: InputProps) => <TextField {...props} type="password" />,
  TextArea,
});

type NumericProps = Omit<ComponentProps<'input'>, 'size' | 'value' | 'onChange' | 'min' | 'max'> & {
  value?: number | string | null;
  /** Keep exact digits for survey answers, including values beyond Number.MAX_SAFE_INTEGER. */
  onRawChange?: (text: string) => void;
  min?: number;
  max?: number;
  size?: FieldSize;
  controls?: boolean | 'buttons';
  precision?: number;
  suffix?: ReactNode;
  onChange?: (next: number | null) => void;
  onInvalidDraft?: () => void;
  onPressEnter?: () => void;
};

export function InputNumber({ value, onChange, onRawChange, min, max, size, controls = true, suffix, precision, onInvalidDraft, onPressEnter, className, style, ...props }: NumericProps) {
  const [draft, setDraft] = useState<string>();
  const inputRef = useRef<HTMLInputElement>(null);
  const step = props.step ?? (precision === 0 ? 1 : 'any');
  const normalize = (raw: string) => {
    if (!raw) return null;
    const n = Number(raw);
    return Math.max(min ?? -Infinity, Math.min(max ?? Infinity, precision === undefined ? n : Number(n.toFixed(precision))));
  };
  const updateDraft = (raw: string, badInput = false) => {
    setDraft(raw);
    onRawChange?.(raw);
    if (!badInput) onChange?.(normalize(raw));
  };
  const stepBy = (direction: 1 | -1) => {
    const input = inputRef.current;
    if (!input || input.disabled || input.readOnly) return;
    const before = input.value;
    // Let the browser compute the next value without changing the controlled input.
    const stepper = input.cloneNode() as HTMLInputElement;
    stepper.value = before;
    if (step === 'any') {
      stepper.step = '1';
      // Use the current value as the step base so a fractional answer keeps its fraction.
      if (before) {
        stepper.defaultValue = before;
        stepper.removeAttribute('min');
      }
    }
    stepper.stepUp(direction);
    const next = stepper.value;
    if (next !== before && (min === undefined || stepper.valueAsNumber >= min)) updateDraft(next);
  };
  return <InputGroup data-size={size} className={className} style={style}>
    <InputGroupInput {...props} ref={inputRef} type="number" min={min} max={max} step={step}
      className={controls === true ? undefined : 'sv-no-stepper'}
      value={draft ?? value ?? ''}
      onChange={event => updateDraft(event.currentTarget.value, event.currentTarget.validity.badInput)}
      onBlur={event => {
        setDraft(undefined);
        if (event.currentTarget.validity.badInput) onInvalidDraft?.();
        else props.onBlur?.(event);
      }}
      onKeyDown={event => {
        props.onKeyDown?.(event);
        if (event.key === 'Enter' && event.currentTarget.validity.badInput) {
          event.preventDefault();
          event.currentTarget.blur();
        } else if (event.key === 'Enter' && onPressEnter) {
          event.preventDefault();
          setDraft(undefined);
          onPressEnter();
        }
      }} />
    {suffix && <span className="sv-field-unit">{suffix}</span>}
    {controls === 'buttons' && (
      <span className="sv-number-stepper">
        <IconButton variant="ghost" aria-label="Увеличить значение" disabled={props.disabled || props.readOnly}
          onMouseDown={event => event.preventDefault()} onClick={() => stepBy(1)}>
          <ChevronUp className="size-4" aria-hidden />
        </IconButton>
        <IconButton variant="ghost" aria-label="Уменьшить значение" disabled={props.disabled || props.readOnly}
          onMouseDown={event => event.preventDefault()} onClick={() => stepBy(-1)}>
          <ChevronDown className="size-4" aria-hidden />
        </IconButton>
      </span>
    )}
  </InputGroup>;
}

