import { IconButton } from '@/components/ui/icon-button';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useMediaQuery } from '../../hooks/useMediaQuery';

interface FieldMoveControlsProps {
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

export const FieldMoveControls = ({
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
}: FieldMoveControlsProps) => {
  // Bigger tap targets on a phone
  const buttonSize = useMediaQuery('(max-width: 1055px)') ? 'md' : 'sm';

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4px)' }}>
      <IconButton
        variant="ghost"
        size={buttonSize}
        aria-label="Переместить вверх"
        disabled={!canMoveUp}
        onClick={onMoveUp}
      >
        <ArrowUp aria-hidden="true" />
      </IconButton>
      <IconButton
        variant="ghost"
        size={buttonSize}
        aria-label="Переместить вниз"
        disabled={!canMoveDown}
        onClick={onMoveDown}
      >
        <ArrowDown aria-hidden="true" />
      </IconButton>
    </div>
  );
};
