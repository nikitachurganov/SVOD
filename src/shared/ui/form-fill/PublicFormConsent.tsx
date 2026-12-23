import { Checkbox } from '@/components/ui/fields/choices';

interface PublicFormConsentProps {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  required?: boolean;
  invalid?: boolean;
  disabled?: boolean;
}

export const PublicFormConsent = ({ id, checked, onChange, required, invalid, disabled }: PublicFormConsentProps) => {
  const noteId = `${id}-note`;
  const errorId = `${id}-error`;

  return (
    <div className="public-form-flow__privacy-consent">
      <Checkbox
        id={id}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        disabled={disabled}
        aria-required={required || undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${errorId} ${noteId}` : noteId}
      >
        Я согласен на сохранение в моём браузере анонимного идентификатора (cookie).
      </Checkbox>
      {invalid && (
        <p id={errorId} className="public-form-flow__privacy-error" role="alert">
          Подтвердите согласие, чтобы отправить ответы.
        </p>
      )}
      <p id={noteId} className="public-form-flow__privacy-note">
        Идентификатор помогает отличать повторные ответы с одного устройства от ответов разных людей.
        С ним не связываются имя, почта и IP-адрес. Подробнее — в{' '}
        <a href="/legal#privacy" target="_blank" rel="noreferrer">политике конфиденциальности</a>.
      </p>
    </div>
  );
};
