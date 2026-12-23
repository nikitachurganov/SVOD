import { CheckboxRoot } from '../checkbox';
import { RadioGroupItem, RadioGroupRoot } from '../radio-group';
import { SwitchRoot } from '../switch';
import { Label } from '../label';
import { createContext, useContext, useId, useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react';
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { FieldSize } from '@/shared/ui/fieldSize';

type ChoiceProps = Omit<ComponentProps<typeof CheckboxRoot>, 'checked' | 'defaultChecked' | 'onCheckedChange' | 'onChange' | 'value'> & {
  checked?: boolean;
  defaultChecked?: boolean;
  value?: string | number;
  onChange?: (event: { target: { checked: boolean; value: string } }) => void;
  size?: FieldSize;
  indeterminate?: boolean;
  styles?: { root?: CSSProperties; icon?: CSSProperties };
};
type Option = { label: ReactNode; value: string; disabled?: boolean };
type RadioProps = Omit<ComponentProps<typeof RadioGroupRoot>, 'onChange' | 'defaultValue' | 'value' | 'onValueChange'> & {
  defaultValue?: string | number;
  size?: FieldSize;
  options?: Option[];
  value?: string | number;
  onChange?: ChoiceProps['onChange'];
};
const RadioContext = createContext<Pick<RadioProps, 'size'> | null>(null);

function Choice({ kind, size, className, children, style, styles, indeterminate, checked, defaultChecked,
  onChange, name, value, ...props }: ChoiceProps & { kind: 'checkbox' | 'radio' | 'button' }) {
  const parent = useContext(RadioContext);
  const group = kind === 'checkbox' ? null : parent;
  const readOnly = !group && !onChange && checked !== undefined;
  const root = {
    className: cn('sv-choice inline-flex leading-normal', className),
    'data-kind': kind, 'data-size': size ?? group?.size, style: { ...style, ...styles?.root },
  };
  const key = String(value ?? 'on');
  const notify = (next: boolean) => onChange?.({ target: { checked: next, value: key } });
  if (kind === 'checkbox') {
    return <Label {...root}>
      <CheckboxRoot {...props} name={name} value={key} style={styles?.icon}
        checked={indeterminate ? 'indeterminate' : checked} defaultChecked={defaultChecked}
        tabIndex={readOnly ? -1 : props.tabIndex} aria-readonly={readOnly || undefined}
        onCheckedChange={next => notify(next === true)} />
      {children != null && <span>{children}</span>}
    </Label>;
  }

  const itemProps = {
    ...props, value: key, ...(readOnly && { tabIndex: -1 }),
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
      props.onClick?.(event);
      if (group && !event.defaultPrevented && event.currentTarget.dataset.state !== 'checked') notify(true);
    },
  };
  const item = kind === 'button'
    ? <RadioGroupItem {...itemProps} {...root}>{children}</RadioGroupItem>
    : <Label {...root}>
        <RadioGroupItem {...itemProps} style={styles?.icon} />
        {children != null && <span>{children}</span>}
      </Label>;
  if (group) return item;
  return <RadioGroupRoot {...(readOnly && { tabIndex: -1 })} name={name} value={checked === undefined ? undefined : checked ? key : null}
    defaultValue={defaultChecked ? key : undefined} onValueChange={() => notify(true)}>
    {item}
  </RadioGroupRoot>;
}

function CheckboxGroup({ options = [], value = [], onChange, disabled, ...props }: Omit<ComponentProps<'div'>, 'onChange'> & {
  options?: Option[]; value?: string[]; onChange?: (values: string[]) => void; disabled?: boolean;
}) {
  return <div role="group" {...props} className={cn('sv-choice-group', props.className)}>
    {options.map(item => <Choice kind="checkbox" key={item.value} checked={value.includes(item.value)}
      disabled={disabled || item.disabled} onChange={e => onChange?.(e.target.checked
        ? [...value, item.value] : value.filter(key => key !== item.value))}>{item.label}</Choice>)}
  </div>;
}

function RadioGroup(input: RadioProps) {
  const { name, value, defaultValue, disabled, onChange, options, size, children, ...props } = input;
  // Radix reserves undefined for uncontrolled groups. A cleared survey answer stays controlled.
  const selected = 'value' in input ? (value == null ? null : String(value)) : undefined;
  const generated = useId();
  return <RadioContext.Provider value={{ size }}>
    <RadioGroupRoot {...props} name={name ?? generated} disabled={disabled} data-size={size}
      value={selected}
      defaultValue={defaultValue == null ? undefined : String(defaultValue)}
      onValueChange={next => onChange?.({ target: { value: next, checked: true } })}>
      {options?.map(item => <Choice key={item.value} kind="radio" value={item.value} disabled={item.disabled}>{item.label}</Choice>) ?? children}
    </RadioGroupRoot>
  </RadioContext.Provider>;
}

export const Checkbox = Object.assign((props: ChoiceProps) => <Choice {...props} kind="checkbox" />, { Group: CheckboxGroup });
export const Radio = Object.assign((props: ChoiceProps) => <Choice {...props} kind="radio" />, {
  Group: RadioGroup,
  Button: (props: ChoiceProps) => <Choice {...props} kind="button" />,
});

export function Switch({ checked, defaultChecked, onChange, size, loading, disabled, checkedChildren, unCheckedChildren, ...props }:
  Omit<ComponentProps<'button'>, 'onChange'> & {
    checked?: boolean; defaultChecked?: boolean; onChange?: (checked: boolean) => void; size?: FieldSize;
    loading?: boolean; checkedChildren?: ReactNode; unCheckedChildren?: ReactNode;
  }) {
  return <SwitchRoot {...props} checked={checked} defaultChecked={defaultChecked}
    disabled={disabled || loading} aria-busy={loading || undefined} size={size} onCheckedChange={onChange}>
    {checkedChildren && <span data-label="checked">{checkedChildren}</span>}
    {unCheckedChildren && <span data-label="unchecked">{unCheckedChildren}</span>}
  </SwitchRoot>;
}

export function Rate({ value, count = 5, disabled, allowClear, onChange }: {
  value?: number; count?: number; disabled?: boolean; allowClear?: boolean; onChange?: (value: number | null) => void;
}) {
  const [hover, setHover] = useState<number>();
  return <div role="group" aria-label="Оценка" className="sv-stars" onMouseLeave={() => setHover(undefined)}>
    {Array.from({ length: count }, (_, i) => <button key={i} type="button" disabled={disabled}
      onMouseEnter={() => !disabled && setHover(i + 1)}
      onClick={() => onChange?.(allowClear && value === i + 1 ? null : i + 1)}
      aria-pressed={value === i + 1} aria-label={String(i + 1)}>
      <Star fill={(hover ?? value ?? 0) > i ? 'currentColor' : 'none'} />
    </button>)}
  </div>;
}

export function Slider({ value, min = 0, max = 100, onChange, ariaLabelForHandle, ...props }: {
  min?: number; max?: number; step?: number; value?: number; disabled?: boolean;
  onChange?: (value: number) => void; ariaLabelForHandle?: string;
}) {
  return <input type="range" className="sv-slider" aria-label={ariaLabelForHandle ?? 'Оценка'} min={min} max={max}
    value={value ?? min}
    onClick={event => { if (value == null && event.currentTarget.valueAsNumber === min) onChange?.(min); }}
    onKeyDown={event => {
      if (value == null && event.key === 'Home') { event.preventDefault(); onChange?.(min); }
    }}
    onChange={e => onChange?.(e.target.valueAsNumber)} {...props} />;
}

