import { useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Paperclip, SendHorizontal } from 'lucide-react';
import { IconButton } from './icon-button';
import type { FieldBackground } from '@/shared/ui/fieldBackground';
import './message-input.css';

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  renderSendButton?: (button: ReactElement) => ReactNode;
  placeholder: string;
  label?: string;
  maxLength?: number;
  maxTextHeight?: number;
  disabled?: boolean;
  loading?: boolean;
  background?: FieldBackground;
  onAttach?: () => void;
  attachments?: ReactNode;
  error?: string;
};

export function MessageInput({
  value, onChange, onSend, placeholder, label = placeholder, maxLength, maxTextHeight = 112,
  disabled, loading, background = 'gray', onAttach, attachments, error, renderSendButton,
}: Props) {
  const input = useRef<HTMLTextAreaElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(false);
  const locked = disabled || loading;
  const filled = !!value.trim() || !!attachments;
  const expanded = focused || filled;
  const canSend = !locked && filled;
  const sendButton = (
    <IconButton type="button" className="size-8 disabled:bg-fill-hover disabled:text-muted-foreground"
      aria-label="Отправить" loading={loading} disabled={!canSend} onClick={onSend}>
      <SendHorizontal />
    </IconButton>
  );

  // Measure the natural height separately so the buttons follow the animated bottom edge.
  useLayoutEffect(() => {
    const frame = row.current!;
    const body = content.current!;
    const observer = new ResizeObserver(() => {
      frame.style.height = `${body.getBoundingClientRect().height}px`;
    });
    observer.observe(body, { box: 'border-box' });
    return () => observer.disconnect();
  }, []);

  return (
    <div
      className="sv-ui message-input"
      data-field-background={background}
      data-expanded={expanded}
      data-focused={focused}
      data-disabled={!!locked}
      aria-busy={loading}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      onClick={event => {
        if (event.target === event.currentTarget) input.current?.focus();
      }}
    >
      <div className="message-input__row" ref={row}>
        <div className="message-input__content" ref={content} onClick={() => input.current?.focus()}>
          <textarea
            ref={input}
            rows={1}
            value={value}
            aria-label={label}
            aria-invalid={!!error}
            placeholder={placeholder}
            disabled={locked}
            maxLength={maxLength}
            style={{ maxHeight: maxTextHeight }}
            onFocus={() => setFocused(true)}
            onChange={event => onChange(event.target.value)}
            onKeyDown={event => {
              if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
              event.preventDefault();
              if (canSend && !event.repeat) onSend();
            }}
          />
        </div>
        <div className="message-input__actions">
          {onAttach && (
            <IconButton type="button" className="size-8 text-muted-foreground" variant="secondary"
              aria-label="Прикрепить файл" disabled={locked} onClick={onAttach}>
              <Paperclip />
            </IconButton>
          )}
          {renderSendButton ? renderSendButton(sendButton) : sendButton}
        </div>
      </div>
      {attachments && <div className="flex flex-wrap gap-3">{attachments}</div>}
      {error && <div className="text-destructive" role="alert">{error}</div>}
    </div>
  );
}
