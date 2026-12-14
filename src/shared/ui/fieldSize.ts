export const fieldSizes = {
  small: 'h-[var(--app-control-sm,36px)] text-sm',
  middle: 'h-[var(--app-control-md,44px)] text-base',
  large: 'h-[var(--app-control-lg,64px)] text-lg',
};

export type FieldSize = keyof typeof fieldSizes;
