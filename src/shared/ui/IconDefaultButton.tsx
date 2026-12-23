import { AppButton as Button } from '@/shared/ui/AppButton';
import type { AppButtonProps as ButtonProps } from './AppButton';

export type IconDefaultButtonProps = Omit<ButtonProps, 'variant' | 'color' | 'type'>;

/** Icon-only action button: outlined, default color. */
export const IconDefaultButton = ({
  size = 'small',
  ...rest
}: IconDefaultButtonProps) => (
  <Button variant="outlined" color="default" size={size} {...rest} />
);
