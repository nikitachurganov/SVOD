import { useEffect, useRef } from 'react';
import { drawArkady } from './arkady';

export function HomeBanner({ greeting }: { greeting: string }) {
  const avatar = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = avatar.current;
    const track = canvas?.parentElement;
    const context = canvas?.getContext('2d');
    if (!canvas || !track || !context) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false;
    let frame = 0;
    let elapsed = 0;
    let previous = 0;
    let distance = 0;
    let scale = 1;

    function paint() {
      const position = drawArkady(context!, reduced.matches ? 0 : elapsed, distance);
      canvas!.style.transform = `translateX(${position * scale}px)`;
    }

    function tick(now: number) {
      if (previous) elapsed += Math.min(now - previous, 80) / 1000;
      previous = now;
      paint();
      frame = requestAnimationFrame(tick);
    }

    function sync() {
      cancelAnimationFrame(frame);
      previous = 0;
      paint();
      if (visible && !reduced.matches) frame = requestAnimationFrame(tick);
    }

    const layout = new ResizeObserver(() => {
      if (!canvas.clientWidth) return;
      scale = canvas.clientWidth / canvas.width;
      distance = Math.max(0, track.clientWidth - canvas.clientWidth) / scale;
      paint();
    });
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    layout.observe(track);
    layout.observe(canvas);
    visibility.observe(track);
    reduced.addEventListener('change', sync);
    return () => {
      cancelAnimationFrame(frame);
      layout.disconnect();
      visibility.disconnect();
      reduced.removeEventListener('change', sync);
    };
  }, []);

  return (
    <div className="app-home-banner">
      <div>
        <h3>{greeting}</h3>
        <div className="app-home-banner__track" aria-hidden="true">
          <canvas ref={avatar} width={360} height={280} />
        </div>
      </div>
    </div>
  );
}
