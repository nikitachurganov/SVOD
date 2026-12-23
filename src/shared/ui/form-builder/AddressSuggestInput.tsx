import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import type { FormFieldInstance } from '../../types/form-builder.types';
import { getAddressFillConfig } from '../../utils/fieldConfig';
import {
  isAddressFieldValue,
  type AddressFieldValue,
} from '../../types/field-values.types';
import { FieldLabel } from './FieldLabel';

interface AddressSuggestInputProps {
  field: FormFieldInstance;
  value: AddressFieldValue | string | undefined;
  onChange: (value: AddressFieldValue) => void;
  error?: string;
}

const toDisplayValue = (value: AddressFieldValue | string | undefined): string => {
  if (isAddressFieldValue(value)) return value.displayValue;
  return typeof value === 'string' ? value : '';
};

/** The address typed by hand: the service has no address suggestions */
export const AddressSuggestInput = ({ field, value, onChange, error }: AddressSuggestInputProps) => {
  const config = getAddressFillConfig(field);
  const current = toDisplayValue(value);
  const [query, setQuery] = useState(current);

  useEffect(() => {
    setQuery(current);
  }, [current]);

  const handleChange = (text: string) => {
    setQuery(text);
    onChange({ displayValue: text, provider: 'none' });
  };

  return (
    <div style={{ marginBottom: 'var(--space-24px)' }}>
      <FieldLabel
        label={field.label || 'Адрес'}
        required={field.required}
        htmlFor={`field-${field.id}`}
      />
      <Input
        value={query}
        disabled={config.disabled}
        onChange={(event) => handleChange(event.target.value)}
        id={`field-${field.id}`}
        placeholder={config.placeholder ?? 'Введите адрес'}
        aria-invalid={Boolean(error)}
      />
      {field.description ? (
        <div style={{ color: 'var(--app-text-helper)', fontSize: '0.75rem', marginTop: 'var(--space-8px)' }}>
          {field.description}
        </div>
      ) : null}
      {error ? (
        <div style={{ color: 'var(--app-text-error)', fontSize: '0.75rem', marginTop: 'var(--space-4px)' }}>
          {error}
        </div>
      ) : null}
    </div>
  );
};
