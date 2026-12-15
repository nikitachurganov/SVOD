import { useLayoutEffect, useState, type CSSProperties, type TextareaHTMLAttributes } from 'react';
import { useElementWidth } from '../../hooks/useElementWidth';
import type { FieldBackground } from '../fieldBackground';
import { controlSizes, type FieldSize } from '../fieldSize';
import { cn } from '@/lib/utils';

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
  size?: FieldSize;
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
  size = 'middle',
  className,
  ...rest
}: AutoGrowInputProps) => {
  const [element, setElement] = useState<HTMLTextAreaElement | null>(null);
  const width = useElementWidth(fixedRows === undefined ? element : null);

  useLayoutEffect(() => {
    if (!element || fixedRows !== undefined) return;
    element.style.setProperty('height', 'auto');
    const border = background ? element.offsetHeight - element.clientHeight : 0;
    element.style.setProperty('height', `${element.scrollHeight + border}px`);
  }, [element, value, fixedRows, width, background, size]);

  return (
    <textarea
      {...rest}
      className={background ? cn('sv-field min-h-[var(--app-field-height)] px-[var(--app-field-padding)] py-[max(0px,calc((var(--app-field-height)-1lh-2px)/2))]', controlSizes[size], className) : className}
      data-size={background ? size : undefined}
      data-field-background={background}
      ref={setElement}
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
        lineHeight: background ? undefined : 'inherit',
        ...style,
      }}
    />
  );
};
