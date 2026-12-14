import type { ComponentProps, ReactNode } from 'react';
import { Folder, MoreHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { IconButton, type IconButtonProps } from '@/components/ui/icon-button';
import { cn } from '@/lib/utils';
import { UserAvatar } from '../UserAvatar';
import { ResearchStatus } from './ResearchStatus';
import './research-row.css';

type ResearchRowProps = {
  name: string;
  to: ComponentProps<typeof Link>['to'];
  navigationState?: ComponentProps<typeof Link>['state'];
  author: ComponentProps<typeof UserAvatar>;
  status: ComponentProps<typeof ResearchStatus>['status'];
  responseCount?: number;
  projectName?: string;
  showProject?: boolean;
  actions: ReactNode;
};

export function ResearchRow({ name, to, navigationState, author, status, responseCount, projectName, showProject, actions }: ResearchRowProps) {
  return (
    <li
      data-slot="research-row"
      title={projectName && `${projectName} · ${author.name || 'Автор неизвестен'}`}
      className={cn(
        'app-research-row relative flex min-w-0 items-center rounded-lg bg-fill pl-5 pr-1 transition-colors hover:bg-fill-hover active:bg-fill-pressed',
        showProject ? 'h-14' : 'h-11',
      )}
    >
      <div className="min-w-0 flex-1 pr-4">
        <Link to={to} state={navigationState} className="app-research-row__link block truncate text-[13px] font-medium text-foreground no-underline after:absolute after:inset-0 after:content-[''] focus-visible:outline-none sm:text-sm">{name}</Link>
        {showProject && <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
          <Folder className="size-3 shrink-0" aria-hidden="true" />
          <span className="truncate"><span className="sr-only">Проект: </span>{projectName}</span>
        </div>}
      </div>
      {!!responseCount && responseCount > 0 && <span className="mr-5 shrink-0 whitespace-nowrap text-xs text-muted-foreground sm:text-[13px]">{responseCount} отв.</span>}
      <UserAvatar {...author} className={cn('mr-2.5', author.className)} />
      <ResearchStatus status={status} />
      <div className="app-research-row__actions">{actions}</div>
    </li>
  );
}

export function ResearchRowActions({ className, ...props }: Omit<IconButtonProps, 'variant' | 'size' | 'children'>) {
  return (
    <IconButton
      {...props}
      variant="ghost"
      size="sm"
      data-research-row-actions=""
      className={cn('relative z-10 text-muted-foreground', className)}
    >
      <MoreHorizontal aria-hidden="true" />
    </IconButton>
  );
}
