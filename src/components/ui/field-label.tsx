import type { ReactNode } from 'react';
import type { FieldSize } from '@/shared/ui/fieldSize';
import { IS_CLASSIC } from '@/shared/config/design';
import { Label } from './label';

type FieldLabelProps = {
  htmlFor: string;
  label: string;
  size?: FieldSize | number;
  children: ReactNode;
};

export function FieldLabel({ htmlFor, label, size, children }: FieldLabelProps) {
  return (
    <div className="sv-labeled-field grid gap-1" data-size={size}>
      <Label htmlFor={htmlFor} className={IS_CLASSIC ? 'font-medium leading-5' : 'text-sm font-normal leading-5'}>
        {label}
      </Label>
      {children}
    </div>
  );
}
