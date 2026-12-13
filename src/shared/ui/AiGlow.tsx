import { useId } from 'react';
import './AiGlow.css';
import { IS_CLASSIC } from '@/shared/config/design';

/** Decorative light on the border of .survey-ai-toggle or .survey-ai-glow. */
export const AiGlow = () => {
  const id = useId();
  if (IS_CLASSIC) return null;

  const trail = `${id}-trail`;
  const core = `${id}-core`;
  const outline = { x: 0.5, y: 0.5, pathLength: 100 };

  return (
    <span className="ai-glow__ring" aria-hidden="true">
      <svg className="block size-full">
        <defs>
          <mask id={trail}>
            <rect className="ai-glow__path ai-glow__mask" {...outline} />
          </mask>
          <mask id={core}>
            <rect className="ai-glow__path ai-glow__mask ai-glow__mask--core" {...outline} />
          </mask>
        </defs>
        <rect className="ai-glow__path ai-glow__stroke" mask={`url(#${trail})`} {...outline} />
        <rect className="ai-glow__path ai-glow__stroke ai-glow__stroke--core" mask={`url(#${core})`} {...outline} />
      </svg>
    </span>
  );
};
