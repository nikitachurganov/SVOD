import { Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useOrganization } from '../../hooks/organization.hooks';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { IS_CLASSIC } from '../../config/design';
import { Button, HOME_BUTTON_CLASS, HOME_ICON_BUTTON_CLASS } from '@/components/ui/button';

export const CreateResearchButton = ({ compact = false }: { compact?: boolean }) => {
  const navigate = useNavigate();
  const { canEdit, activeOrganization } = useOrganization();
  const isPhone = useMediaQuery('(max-width: 767px)');
  if (!canEdit || !activeOrganization) return null;
  const square = !compact && !IS_CLASSIC && isPhone;
  return (
    <Button
      type="button"
      size={square ? 'icon-sm' : 'sm'}
      className={compact ? undefined : `shadow-xs ${square ? HOME_ICON_BUTTON_CLASS : HOME_BUTTON_CLASS}`}
      aria-label={square ? 'Новый тест' : undefined}
      onClick={() => navigate('/surveys/new')}
    >
      {square ? <Plus aria-hidden="true" /> : 'Новый тест'}
    </Button>
  );
};
