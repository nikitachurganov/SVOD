import { useEffect, useState } from 'react';

/** How far a page has to be scrolled to count: not the bounce of a finger resting on it */
const THRESHOLD = 8;

/**
 * Whether the page in the content area is scrolled down. Every page brings its own scrolling box, so the
 * scrolls are heard on their way down to it; sideways rows and small boxes inside a page do not count.
 */
export const usePageScrolled = (enabled: boolean) => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const content = enabled ? document.getElementById('main-content') : null;
    if (!content) return;
    let page: HTMLElement | null = null;
    const onScroll = (event: Event) => {
      const box = event.target as HTMLElement;
      if (box.clientWidth < content.clientWidth * 0.9 || box.clientHeight < content.clientHeight * 0.5) return;
      if (box !== page && box.scrollHeight <= box.clientHeight) return;
      page = box;
      setScrolled(box.scrollTop > THRESHOLD);
    };
    // A page that is gone takes its scroll with it, and the next one starts at the top without an event
    const observer = new MutationObserver(() => {
      if (!page || page.isConnected) return;
      page = null;
      setScrolled(false);
    });
    content.addEventListener('scroll', onScroll, { capture: true, passive: true });
    observer.observe(content, { childList: true, subtree: true });
    return () => {
      content.removeEventListener('scroll', onScroll, { capture: true });
      observer.disconnect();
    };
  }, [enabled]);

  return enabled && scrolled;
};
