// Apply these on the outer control. Phone mirrors and individual tabs inherit the metrics.
export const controlSizes = {
  small: 'sv-control-sm text-sm',
  middle: 'sv-control-md text-base',
  large: 'sv-control-lg text-lg',
};

export const controlBox = 'h-[var(--app-field-height)] rounded-[var(--app-field-radius)] px-[var(--app-field-padding)] gap-[var(--control-gap)]';

// Legacy controls keep their pre-redesign styling.
export const classicFieldSizes = {
  small: 'h-[var(--app-control-sm,36px)] text-sm',
  middle: 'h-[var(--app-control-md,44px)] text-base',
  large: 'h-[var(--app-control-lg,64px)] text-lg',
};

export type FieldSize = keyof typeof controlSizes;
