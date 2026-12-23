import { useLayoutEffect, useRef, type FormEvent, type RefObject } from 'react';
import { ArrowUp } from 'lucide-react';
import { IconButton } from './icon-button';
import './prompt-input.css';

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  inputRef?: RefObject<HTMLTextAreaElement | null>;
  label: string;
  placeholder: string;
  maxLength?: number;
  disabled?: boolean;
  loading?: boolean;
};

/** Prompt field matching the landing hero, with a compact layout for chats. */
export function PromptInput({
  value, onChange, onSubmit, inputRef, label, placeholder, maxLength, disabled = false, loading = false,
}: Props) {
  const field = useRef<HTMLTextAreaElement>(null);
  const locked = disabled || loading;
  useLayoutEffect(() => {
    const textarea = field.current;
    if (!textarea) return;
    const resize = () => {
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
    };
    resize();
    const observer = new ResizeObserver(resize);
    if (textarea.parentElement) observer.observe(textarea.parentElement);
    return () => observer.disconnect();
  }, [value]);

  return (
    <form className="sv-ui prompt-input" onSubmit={onSubmit} aria-busy={loading}>
      <textarea
        ref={node => { field.current = node; if (inputRef) inputRef.current = node; }}
        rows={2}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        maxLength={maxLength}
        disabled={locked}
        onChange={event => onChange(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing && !event.repeat) {
            event.preventDefault();
            if (value.trim() && !locked) event.currentTarget.form?.requestSubmit();
          }
        }}
      />
      <div className="prompt-input__bottom">
        <IconButton type="submit" size="md" aria-label="Отправить" loading={loading} disabled={locked || !value.trim()}>
          <ArrowUp aria-hidden="true" />
        </IconButton>
      </div>
    </form>
  );
}
