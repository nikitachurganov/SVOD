import type { ComponentProps } from 'react';
import type { Tag } from '@/components/ui/tag';

type Tone = NonNullable<ComponentProps<typeof Tag>['tone']>;

const tones: Record<string, Tone> = {
  success: 'success', green: 'success', lime: 'success',
  processing: 'info', blue: 'info', cyan: 'info', geekblue: 'info',
  warning: 'warning', gold: 'warning', orange: 'warning',
  error: 'danger', red: 'danger', volcano: 'danger',
  purple: 'brand', magenta: 'brand',
};

export function statusTone(color?: string): Tone {
  return color && Object.hasOwn(tones, color) ? tones[color] : 'neutral';
}
