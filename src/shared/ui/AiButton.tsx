import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AppButton, type AppButtonProps } from './AppButton';
import { AiGlow } from './AiGlow';

export type AiButtonProps = AppButtonProps;

/** AI actions share the regular button sizes and states, with an animated border. */
export const AiButton = ({ children, className, icon = <Sparkles aria-hidden />, type, variant, ...props }: AiButtonProps) => (
  <AppButton
    type={type}
    variant={variant ?? (type ? undefined : 'filled')}
    {...props}
    className={cn('survey-ai-toggle relative aria-pressed:border-primary', className)}
    icon={<>{icon}<AiGlow /></>}
  >
    {children}
  </AppButton>
);
