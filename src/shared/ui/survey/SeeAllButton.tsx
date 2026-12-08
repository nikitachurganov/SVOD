import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

/** «Посмотреть все» under a block of the home page: an outline button as wide as the block. */
export const SeeAllButton = ({ to, label }: { to: string; label: string }) => <div className="app-home-more">
  <Button asChild variant="outline" className="h-8 w-full rounded-lg px-3.5 text-xs font-semibold">
    <Link to={to} aria-label={label}>Посмотреть все</Link>
  </Button>
</div>;
