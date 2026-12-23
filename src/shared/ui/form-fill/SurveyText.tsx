import { useLayoutEffect, useRef, useState } from 'react';

// Keep each long word intact until it exceeds a whole line. Chromium may not
// have a Russian hyphenation dictionary, so provide optional break points.
function LongWord({ word }: { word: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [wrap, setWrap] = useState(false);
  useLayoutEffect(() => {
    const node = ref.current!;
    const measure = () => setWrap(node.offsetHeight > parseFloat(getComputedStyle(node).lineHeight) * 1.5);
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    measure();
    return () => observer.disconnect();
  }, []);
  return <span ref={ref} className="app-long-word">
    {wrap ? word.replace(/(\p{L}{3})(?=\p{L}{3})/gu, '$1\u00ad') : word}
  </span>;
}

export function SurveyText({ children }: { children: string }) {
  if (!/\p{L}{12,}/u.test(children)) return children;
  return children.split(/(\s+)/u).map((part, i) =>
    /\p{L}{12,}/u.test(part) ? <LongWord key={i} word={part} /> : part);
}

export function FieldDescription({ text }: { text?: string }) {
  return text?.trim() ? <div className="sv-form-extra app-field-description"><SurveyText>{text}</SurveyText></div> : null;
}
