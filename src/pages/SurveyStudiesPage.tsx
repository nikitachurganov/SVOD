import { useLayoutEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../shared/hooks/auth.hooks';
import { useOrganization } from '../shared/hooks/organization.hooks';
import { useSurveyCatalog } from '../shared/hooks/useSurveyCatalog';
import { readResearchFilters, selectResearch } from '../shared/utils/surveyCatalog';
import { CreateResearchButton } from '../shared/ui/survey/CreateResearchButton';
import { ResearchList } from '../shared/ui/survey/ResearchList';
import { StudiesFilters } from '../shared/ui/survey/StudiesFilters';
import { Button } from '@/components/ui/button';
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';

const PAGE_SIZE = 20;

export const SurveyStudiesPage = () => {
  const { user } = useAuth();
  const { activeOrganization } = useOrganization();
  const catalog = useSurveyCatalog(activeOrganization?.id ?? null);
  const [params, setParams] = useSearchParams();
  const filters = readResearchFilters(params);
  const list = selectResearch(catalog.surveys, user?.id, filters);
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const page = Math.max(1, Math.min(Math.floor(Number(params.get('page')) || 1), pages));
  const listViewport = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    listViewport.current?.scrollTo(0, 0);
  }, [params, page]);

  useLayoutEffect(() => {
    const viewport = listViewport.current;
    if (!viewport) return;
    const updateFades = () => {
      const { scrollTop, scrollHeight, clientHeight } = viewport;
      // Vary the strength near each end so the gradient never shrinks to a hard edge.
      const fade = (distance: number) => String(distance <= 1 ? 0 : Math.min(distance / 32, 1));
      viewport.style.setProperty('--fade-top', fade(scrollTop));
      viewport.style.setProperty('--fade-bottom', fade(scrollHeight - clientHeight - scrollTop));
    };
    const observer = new ResizeObserver(updateFades);
    observer.observe(viewport);
    for (const child of Array.from(viewport.children)) observer.observe(child);
    viewport.addEventListener('scroll', updateFades, { passive: true });
    updateFades();
    return () => {
      viewport.removeEventListener('scroll', updateFades);
      observer.disconnect();
    };
  }, [catalog.surveysLoading, catalog.surveysFailed, list.length, page]);

  const update = (key: string, value: string) => {
    // Two controls can change before React renders the first change from the router.
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };
  const go = (value: number) => (event: React.MouseEvent) => { event.preventDefault(); if (value >= 1 && value <= pages && value !== page) update('page', String(value)); };
  return <div className="app-dashboard-page app-studies-page sv-ui">
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-3.5">
      <div className="shrink-0 space-y-3.5">
        <header className="flex flex-wrap items-center justify-between gap-3 py-1">
          <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">Тесты</h1>
          <CreateResearchButton compact />
        </header>
        <StudiesFilters filters={filters} projects={catalog.projects} onChange={update} />
        {catalog.projectsFailed && (
          <div role="alert" className="flex flex-wrap items-center justify-end gap-2 text-xs">
            <span>Не удалось загрузить проекты</span>
            <Button variant="outline" size="sm" onClick={catalog.refresh}>Повторить</Button>
          </div>
        )}
      </div>
      <div ref={listViewport} className="app-studies-list min-h-0 flex-1 overflow-y-auto overscroll-contain [&>.app-research-rows]:gap-y-1">
        <ResearchList variant="rows" showProject surveys={list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)} loading={catalog.surveysLoading} failed={catalog.surveysFailed} onRetry={catalog.refresh} />
        {list.length > PAGE_SIZE && <Pagination className="pt-3" aria-label="Страницы списка">
          <PaginationContent>
            <PaginationItem><PaginationPrevious href="#" aria-disabled={page === 1} onClick={go(page - 1)} /></PaginationItem>
            {Array.from({ length: pages }, (_, index) => index + 1).map((value) => <PaginationItem key={value}><PaginationLink href="#" isActive={value === page} onClick={go(value)}>{value}</PaginationLink></PaginationItem>)}
            <PaginationItem><PaginationNext href="#" aria-disabled={page === pages} onClick={go(page + 1)} /></PaginationItem>
          </PaginationContent>
        </Pagination>}
      </div>
    </div>
  </div>;
};
