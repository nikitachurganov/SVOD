import type { ComponentProps, ReactNode } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { Link } from 'react-router-dom';
import { IconButton, type IconButtonProps } from '@/components/ui/icon-button';
import { cn } from '@/lib/utils';
import type { SurveyListItem } from '@/shared/api/surveys.api';
import { IS_CLASSIC } from '@/shared/config/design';
import { UserAvatar } from '../UserAvatar';
import { ResearchStatus } from './ResearchStatus';
import { TestTypeIcon } from './TestTypeIcon';
import './research-row.css';

type ResearchRowProps = {
  name: string;
  to: ComponentProps<typeof Link>['to'];
  navigationState?: ComponentProps<typeof Link>['state'];
  author: ComponentProps<typeof UserAvatar>;
  status: ComponentProps<typeof ResearchStatus>['status'];
  responseCount?: number;
  kind?: SurveyListItem['kind'];
  projectName?: string;
  showProject?: boolean;
  actions: ReactNode;
};

export function ResearchRow({ name, to, navigationState, author, status, responseCount, kind, projectName, showProject, actions }: ResearchRowProps) {
  const typeLabel = kind === 'screens' ? 'Экраны' : showProject ? 'Опрос' : undefined;
  const projectLabel = showProject ? projectName || 'Без проекта' : undefined;
  return (
    <li
      data-slot="research-row"
      title={projectName && `${projectName} · ${author.name || 'Автор неизвестен'}`}
      className={cn(
        'app-research-row relative flex min-w-0 items-center rounded-lg pl-5 pr-1 transition-colors',
        IS_CLASSIC
          ? 'bg-fill hover:bg-fill-hover active:bg-fill-pressed'
          : 'bg-secondary hover:bg-[var(--surface-02-hover)] active:bg-[var(--surface-02-pressed)]',
        showProject ? 'min-h-16 py-2' : typeLabel ? 'h-14' : 'h-11',
      )}
    >
      <div className="min-w-0 flex-1 pr-4">
        <Link
          to={to}
          state={navigationState}
          aria-label={showProject ? name : undefined}
          aria-description={projectLabel ? `${typeLabel} · Проект: ${projectLabel}` : undefined}
          className="app-research-row__link flex items-center gap-2 text-[13px] font-medium text-foreground no-underline before:absolute before:inset-0 before:content-[''] focus-visible:outline-none sm:text-sm"
        >
          {showProject && <TestTypeIcon kind={kind} title={typeLabel} />}
          <span className="min-w-0">
            <span className="block truncate">{name}</span>
            {projectLabel && <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">{projectLabel}</span>}
          </span>
        </Link>
        {!showProject && typeLabel && <div className="text-xs text-muted-foreground">{typeLabel}</div>}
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
