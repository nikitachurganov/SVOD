import { IS_CLASSIC } from '../../config/design';

export const CANVAS_BACKGROUND = IS_CLASSIC ? 'var(--app-bg)' : 'var(--semantic-layers-page)';
export const canvasCardStyle = {
  background: 'var(--app-surface)',
  borderRadius: IS_CLASSIC ? 'var(--app-radius-md)' : 'var(--app-radius-sm)',
  backdropFilter: IS_CLASSIC ? undefined : 'blur(3px)',
};
export const CANVAS_CARD_BORDER = IS_CLASSIC ? 'var(--app-border-secondary)' : 'transparent';
