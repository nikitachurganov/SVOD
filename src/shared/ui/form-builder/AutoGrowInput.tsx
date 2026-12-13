import { useLayoutEffect, useRef, type CSSProperties, type TextareaHTMLAttributes } from 'react';
import type { FieldBackground } from '../fieldBackground';

interface AutoGrowInputProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value' | 'rows'> {
  value: string;
  onChange: (value: string) => void;
  style?: CSSProperties;
  /** Allows line breaks (paragraphs of a text block); by default it behaves like an input */
  multiline?: boolean;
  /** Show a fixed number of rows and scroll longer text inside the field. */
  fixedRows?: number;
  background?: FieldBackground;
}

/**
 * A borderless one-line field that grows to show a long text instead of cutting it off.
 * By default it behaves like an input: Enter does not add a line break, pasted line breaks become spaces.
 */
export const AutoGrowInput = ({
  value,
  onChange,
  style,
  onKeyDown,
  multiline = false,
  fixedRows,
  background,
  className,
  ...rest
}: AutoGrowInputProps) => {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || fixedRows !== undefined) return;
    element.style.height = 'auto';
    element.style.height = `${element.scrollHeight}px`;
  }, [value, fixedRows]);

  return (
    <textarea
      {...rest}
      className={background ? ['sv-field', className].filter(Boolean).join(' ') : className}
      data-field-background={background}
      ref={ref}
      rows={fixedRows ?? 1}
      value={value}
      onChange={(event) =>
        onChange(multiline ? event.target.value : event.target.value.replace(/\r?\n/g, ' '))
      }
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !multiline) event.preventDefault();
        onKeyDown?.(event);
      }}
      style={{
        display: 'block',
        resize: 'none',
        height: fixedRows !== undefined ? 'auto' : undefined,
        overflowX: 'hidden',
        overflowY: fixedRows !== undefined ? 'auto' : 'hidden',
        fontFamily: 'inherit',
        lineHeight: 'inherit',
        ...style,
      }}
    />
  );
};
