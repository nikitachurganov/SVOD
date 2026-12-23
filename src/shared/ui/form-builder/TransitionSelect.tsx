import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { FieldBackground } from '../fieldBackground';
import type { TargetOption } from '../../survey-logic/surveyLogicEditor';

// Radix reserves an empty item value for clearing the selection.
const NEXT_IN_ORDER = '__next_in_order__';

interface TransitionSelectProps {
  id?: string;
  'aria-label'?: string;
  size: 'small' | 'middle';
  background?: FieldBackground;
  flex: string | number;
  targets: TargetOption[];
  defaultLabel: string;
  value?: string;
  onChange: (target: string | undefined) => void;
}

export function TransitionSelect({
  targets, defaultLabel, value, onChange, size, background, flex, ...labelProps
}: TransitionSelectProps) {
  const invalid = !!value && !targets.some((target) => target.value === value);
  const options = [{ value: NEXT_IN_ORDER, label: defaultLabel }, ...targets];
  const selectTarget = (next: string) => onChange(next === NEXT_IN_ORDER ? undefined : next);
  const style = { flex, minWidth: 0 };


  return (
    <Select value={invalid ? '' : value || NEXT_IN_ORDER} onValueChange={selectTarget}>
      <SelectTrigger {...labelProps} size={size} background={background} style={style} aria-invalid={invalid || undefined}>
        <SelectValue placeholder={defaultLabel} />
      </SelectTrigger>
      <SelectContent position="popper" align="start" className="w-(--radix-select-trigger-width) min-w-0">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
