import { IS_CLASSIC } from '@/shared/config/design';

/**
 * The orange light that runs along the border of an AI control (styles: research-platform.css).
 * Put it inside an element with the .survey-ai-toggle or .survey-ai-glow class.
 * The spark moves along the outline at an even speed, the ring shows it as a thin line on the border.
 * There is no light outside the edge
 */
export const AiGlow = () =>
  IS_CLASSIC ? null : (
    <span className="ai-glow__ring" aria-hidden="true"><span className="ai-glow__spark" /></span>
  );
