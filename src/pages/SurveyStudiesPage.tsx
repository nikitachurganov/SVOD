import { Funnel, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../shared/hooks/auth.hooks';
import { useOrganization } from '../shared/hooks/organization.hooks';
import { useSurveyCatalog } from '../shared/hooks/useSurveyCatalog';
import { readResearchFilters, selectResearch } from '../shared/utils/surveyCatalog';
import { CreateResearchButton } from '../shared/ui/survey/CreateResearchButton';
import { ResearchList } from '../shared/ui/survey/ResearchList';
import { ResearchSearchField } from '../shared/ui/survey/ResearchSearchField';
import { SURVEY_STATUS_LABEL } from './surveyStatus';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const PAGE_SIZE = 20;
const ALL_PROJECTS = '__all';
const SELECT_CLASS = 'w-full data-[size=default]:h-9';

export const SurveyStudiesPage = () => {
  const { user } = useAuth();
  const { activeOrganization } = useOrganization();
  const catalog = useSurveyCatalog(activeOrganization?.id ?? null);
  const [params, setParams] = useSearchParams();
  const filters = readResearchFilters(params);
  const list = selectResearch(catalog.surveys, user?.id, filters);
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const page = Math.max(1, Math.min(Math.floor(Number(params.get('page')) || 1), pages));
  const filterCount = Number(!!filters.project) + Number(filters.status !== 'all');
  const reset = () => {
    const next = new URLSearchParams(window.location.search);
    for (const key of ['project', 'status', 'page']) next.delete(key);
    setParams(next);
  };
  const update = (key: string, value: string) => {
    // Two controls can change before React renders the first change from the router.
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };
  const go = (value: number) => (event: React.MouseEvent) => { event.preventDefault(); if (value >= 1 && value <= pages && value !== page) update('page', String(value)); };
  return <div className="app-dashboard-page sv-ui">
    <div className="mx-auto w-full max-w-5xl space-y-3.5">
      <header className="flex flex-wrap items-center justify-between gap-3 py-1">
        <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">Тесты</h1>
        <CreateResearchButton compact />
      </header>
      <div className="flex items-center gap-2">
        <ResearchSearchField id="studies-filter-query" value={filters.query} onChange={(value) => update('q', value)} className="flex-1 sm:max-w-64" />
        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" size="icon-sm" className="relative" title="Фильтры" aria-label={filterCount ? `Фильтры (${filterCount})` : 'Фильтры'}>
              <Funnel aria-hidden="true" />
              {filterCount > 0 && <span className="absolute -end-0.5 -top-0.5 size-2 rounded-full bg-primary" aria-hidden="true" />}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" aria-label="Фильтры тестов" className="max-h-(--radix-popover-content-available-height) w-72 max-w-[calc(100vw-2rem)] overflow-y-auto bg-popover p-3">
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="studies-filter-project">Проект</Label>
                <Select value={filters.project || ALL_PROJECTS} onValueChange={(value) => update('project', value === ALL_PROJECTS ? '' : value)}>
                  <SelectTrigger id="studies-filter-project" className={SELECT_CLASS}><SelectValue placeholder="Все проекты" /></SelectTrigger>
                  <SelectContent position="popper"><SelectItem value={ALL_PROJECTS}>Все проекты</SelectItem>{catalog.projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
                {catalog.projectsFailed && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 text-xs"><span>Не удалось загрузить проекты</span><Button variant="outline" size="sm" onClick={catalog.refresh}>Повторить</Button></div>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="studies-filter-status">Статус</Label>
                <Select value={filters.status} onValueChange={(value) => update('status', value)}>
                  <SelectTrigger id="studies-filter-status" className={SELECT_CLASS}><SelectValue /></SelectTrigger>
                  <SelectContent position="popper"><SelectItem value="all">Все, кроме архива</SelectItem>{Object.entries(SURVEY_STATUS_LABEL).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              {filterCount > 0 && <Button variant="ghost" size="sm" className="gap-1 text-muted-foreground" onClick={reset}><X className="size-3.5" aria-hidden="true" />Сбросить</Button>}
            </div>
          </PopoverContent>
        </Popover>
      </div>
      <ResearchList variant="rows" showProject surveys={list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)} loading={catalog.surveysLoading} failed={catalog.surveysFailed} onRetry={catalog.refresh} />
      {list.length > PAGE_SIZE && <Pagination className="pt-3" aria-label="Страницы списка">
        <PaginationContent>
          <PaginationItem><PaginationPrevious href="#" aria-disabled={page === 1} onClick={go(page - 1)} /></PaginationItem>
          {Array.from({ length: pages }, (_, index) => index + 1).map((value) => <PaginationItem key={value}><PaginationLink href="#" isActive={value === page} onClick={go(value)}>{value}</PaginationLink></PaginationItem>)}
          <PaginationItem><PaginationNext href="#" aria-disabled={page === pages} onClick={go(page + 1)} /></PaginationItem>
        </PaginationContent>
      </Pagination>}
    </div>
  </div>;
};
