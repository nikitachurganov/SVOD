import { IS_CLASSIC } from '../../config/design';

/**
 * The builder canvas: a dim work area with question cards on the surface colour (Google Forms).
 * The new design draws the area as a rounded panel inset from the window (FormEditor.tsx) and drops
 * the frame of the cards; the classic design keeps framed cards.
 */
export const CANVAS_BACKGROUND = 'var(--app-surface-dim)';
export const CANVAS_CARD_BACKGROUND = 'var(--app-surface)';
export const CANVAS_CARD_BORDER = IS_CLASSIC ? 'var(--app-border-secondary)' : 'transparent';
