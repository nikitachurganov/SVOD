import { useLayoutEffect, useState } from 'react';

/**
 * The current width of an element, kept up to date with a ResizeObserver. Pass the element from a
 * callback ref (useState setter), so the observer starts once the element appears.
 * Layout choices that depend on the room a block really has (the side menu and the AI column take
 * part of the screen) use this instead of the viewport width.
 */
export const useElementWidth = (element: HTMLElement | null): number => {
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    if (!element) return;
    const update = () => setWidth(Math.round(element.getBoundingClientRect().width));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  return width;
};
