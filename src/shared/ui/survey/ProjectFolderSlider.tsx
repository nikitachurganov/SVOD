import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { createSurveyProject, type SurveyProject, type SurveyProjectPayload } from '../../api/surveys.api';
import { useOrganization } from '../../hooks/organization.hooks';
import { useNotifications } from '../../context/notifications.context';
import { ProjectFormModal } from './ProjectFormModal';
import { SeeAllButton } from './SeeAllButton';
import { resolveFolderColor } from '../../lib/folderColors';
import { pluralizeSurveys } from '../../../pages/surveyStatus';
import { Button, HOME_BUTTON_CLASS, HOME_ICON_BUTTON_CLASS } from '@/components/ui/button';
import { IconButton } from '@/components/ui/icon-button';
import { Skeleton } from '@/components/ui/skeleton';

interface Props {
  projects: SurveyProject[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
}

const arrowClass = 'absolute inset-y-0 z-10 my-auto';

/** Project folders in one horizontal row: scrolled by the arrows, a swipe or the trackpad */
export const ProjectFolderSlider = ({ projects, loading, failed, onRetry }: Props) => {
  const track = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const [formOpen, setFormOpen] = useState(false);
  const { activeOrganization, canEdit } = useOrganization();
  const { notifySuccess } = useNotifications();
  const isPhone = useMediaQuery('(max-width: 767px)');
  const canCreate = canEdit && !!activeOrganization;

  // The catalog reloads itself: creating a project announces the change
  const create = async (payload: SurveyProjectPayload) => {
    if (!activeOrganization || !canEdit) return;
    await createSurveyProject(activeOrganization.id, payload);
    setFormOpen(false);
    notifySuccess('Проект создан');
  };

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const left = el.scrollLeft;
    const right = el.scrollWidth - el.clientWidth - left;
    const start = left <= 1;
    const end = right <= 1;
    // Let the fade recede with the last few pixels of a swipe.
    el.style.setProperty('--fade-left', start ? '0px' : Math.min(left, 56) + 'px');
    el.style.setProperty('--fade-right', end ? '0px' : Math.min(right, 56) + 'px');
    setEdges(prev => prev.start === start && prev.end === end ? prev : { start, end });
  }, []);

  useEffect(() => {
    measure();
    const el = track.current;
    if (!el) return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure, projects.length, loading, failed]);

  const scrollBy = (direction: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: reducedMotion ? 'instant' : 'smooth' });
  };

  return <>
    <header className="app-dashboard-section-header">
      <div className="app-home-title"><h2 id="app-projects-title">Проекты</h2></div>
      {canCreate && <div className="app-dashboard-actions">
        <Button
          variant="secondary"
          size={isPhone ? 'icon-sm' : 'sm'}
          className={isPhone ? HOME_ICON_BUTTON_CLASS : HOME_BUTTON_CLASS}
          aria-label={isPhone ? 'Новый проект' : undefined}
          aria-haspopup="dialog"
          onClick={() => setFormOpen(true)}
        >
          {isPhone ? <Plus aria-hidden="true" /> : 'Новый проект'}
        </Button>
      </div>}
    </header>
    <ProjectFormModal open={formOpen} project={null} onClose={() => setFormOpen(false)} onSubmit={create} />
    {loading ? <div className="app-project-slider" role="status" aria-label="Загрузка проектов">
      {[0, 1, 2].map((key) => <Skeleton key={key} className="app-project-slider__item h-[210px] rounded-2xl" />)}
    </div> : failed ? <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-destructive/40 p-4 text-sm text-destructive">
      <span>Не удалось загрузить проекты</span><Button variant="outline" size="sm" onClick={onRetry}>Повторить</Button>
    </div> : !projects.length ? <p className="py-6 text-sm text-muted-foreground">Проектов пока нет. Проект — это папка для тестов одной темы.</p>
      : <div className="relative">
      <ul ref={track} className="app-project-slider" aria-label="Проекты" onScroll={measure}>
        {projects.map((project) => <li key={project.id} className="project-env app-project-slider__item" data-folder-color={resolveFolderColor(project.color, project.id)}>
          <div className="project-env__tab" aria-hidden /><div className="project-env__shell" aria-hidden /><div className="project-env__sheet" aria-hidden />
          <div className="project-env__panel">
            <div className="project-env__head"><Link to={`/surveys/projects/${project.id}`} className="project-env__link" title={project.description ?? undefined}>{project.name}</Link></div>
            <div className="project-env__count">{pluralizeSurveys(project.surveys_count)}</div>
          </div>
        </li>)}
      </ul>
      {!edges.start && (
        <IconButton variant="floating" size="sm" className={`${arrowClass} -left-1`} aria-label="Предыдущие проекты" onClick={() => scrollBy(-1)}>
          <ChevronLeft aria-hidden="true" />
        </IconButton>
      )}
      {!edges.end && (
        <IconButton variant="floating" size="sm" className={`${arrowClass} -right-1`} aria-label="Следующие проекты" onClick={() => scrollBy(1)}>
          <ChevronRight aria-hidden="true" />
        </IconButton>
      )}
      </div>}
    {!loading && !failed && projects.length > 0 && <SeeAllButton to="/surveys/projects" label="Посмотреть все проекты" />}
  </>;
};
