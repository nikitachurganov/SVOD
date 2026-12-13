import { Link } from 'react-router-dom';
import { Button, HOME_BUTTON_CLASS } from '@/components/ui/button';

/** «Посмотреть все» under a block of the home page: an outline button as wide as the block. */
export const SeeAllButton = ({ to, label }: { to: string; label: string }) => <div className="app-home-more">
  <Button asChild size="sm" variant="outline" className={`w-full ${HOME_BUTTON_CLASS}`}>
    <Link to={to} aria-label={label}>Посмотреть все</Link>
  </Button>
</div>;
