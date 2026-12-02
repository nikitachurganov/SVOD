import { useRef } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../shared/hooks/auth.hooks';
import { useOrganization } from '../shared/hooks/organization.hooks';
import { useSurveyCatalog } from '../shared/hooks/useSurveyCatalog';
import { readResearchFilters, selectResearch } from '../shared/utils/surveyCatalog';
import { CreateResearchButton } from '../shared/ui/survey/CreateResearchButton';
import { ResearchList } from '../shared/ui/survey/ResearchList';
import { SURVEY_STATUS_LABEL } from './surveyStatus';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '@/components/ui/pagination';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Segmented } from '@/components/ui/segmented';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const PAGE_SIZE = 20;
const ALL_PROJECTS = '__all';

export const SurveyStudiesPage = () => {
  const { user } = useAuth();
  const { activeOrganization } = useOrganization();
  const catalog = useSurveyCatalog(activeOrganization?.id ?? null);
  const [params, setParams] = useSearchParams();
  const filters = readResearchFilters(params);
  const list = selectResearch(catalog.surveys, user?.id, filters);
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const page = Math.max(1, Math.min(Math.floor(Number(params.get('page')) || 1), pages));
  const searchInput = useRef<HTMLInputElement>(null);
  const projectName = catalog.projects.find((p) => p.id === filters.project)?.name ?? 'Проект';
  // What is applied, in words: shown as chips above the list and counted on the button
  const applied = [
    filters.scope === 'team' && { key: 'scope', label: 'Исследования команды' },
    !!filters.query.trim() && { key: 'q', label: `«${filters.query.trim()}»` },
    !!filters.project && { key: 'project', label: projectName },
    filters.status !== 'all' && { key: 'status', label: SURVEY_STATUS_LABEL[filters.status as keyof typeof SURVEY_STATUS_LABEL] },
  ].filter((chip): chip is { key: string; label: string } => !!chip);
  const filtered = applied.length > 0;
  const reset = () => setParams((previous) => {
    const next = new URLSearchParams(previous);
    for (const key of ['scope', 'q', 'project', 'status', 'page']) next.delete(key);
    return next;
  });
  const update = (key: string, value: string) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    return next;
  });
  const go = (value: number) => (event: React.MouseEvent) => { event.preventDefault(); if (value >= 1 && value <= pages && value !== page) update('page', String(value)); };
  return <div className="app-dashboard-page sv-ui">
    <div className="mx-auto w-full max-w-5xl space-y-3.5">
      <header className="flex items-center justify-between pb-1 pt-1">
        <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">Исследования</h1>
        <div className="flex items-center gap-1 sm:gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant={filtered ? 'secondary' : 'ghost'} size="sm" className="h-8 gap-1.5 text-foreground/80" aria-label={filtered ? `Фильтры, применено: ${applied.length}` : 'Фильтры'}>
                <SlidersHorizontal className="size-4" />
                <span className="hidden sm:inline">Фильтры</span>
                {filtered && <span className="flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold leading-none text-primary-foreground" aria-hidden="true">{applied.length}</span>}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="sv-ui w-80 gap-3" onOpenAutoFocus={(event) => { event.preventDefault(); searchInput.current?.focus(); }}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">Фильтры</span>
                {filtered && <Button variant="link" size="xs" className="h-auto px-0" onClick={reset}>Сбросить</Button>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="studies-filter-query" className="text-xs text-muted-foreground">Название</Label>
                <Input ref={searchInput} id="studies-filter-query" placeholder="Поиск по названию" value={filters.query} onChange={(e) => update('q', e.target.value)} className="h-9 text-sm" />
              </div>
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-muted-foreground" aria-hidden="true">Чьи исследования</span>
                <Segmented aria-label="Чьи исследования" value={filters.scope} onChange={(value) => update('scope', value)} options={[{ label: 'Мои', value: 'mine' }, { label: 'Вся команда', value: 'team' }]} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="studies-filter-project" className="text-xs text-muted-foreground">Проект</Label>
                <Select value={filters.project || ALL_PROJECTS} onValueChange={(value) => update('project', value === ALL_PROJECTS ? '' : value)}>
                  <SelectTrigger id="studies-filter-project" className="h-9 w-full text-sm"><SelectValue placeholder="Все проекты" /></SelectTrigger>
                  <SelectContent><SelectItem value={ALL_PROJECTS}>Все проекты</SelectItem>{catalog.projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="studies-filter-status" className="text-xs text-muted-foreground">Статус</Label>
                <Select value={filters.status} onValueChange={(value) => update('status', value)}>
                  <SelectTrigger id="studies-filter-status" className="h-9 w-full text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="all">Все, кроме архива</SelectItem>{Object.entries(SURVEY_STATUS_LABEL).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </PopoverContent>
          </Popover>
          <CreateResearchButton compact />
        </div>
      </header>
      {filtered && <div className="flex flex-wrap items-center gap-1.5" aria-label="Применённые фильтры">
        {applied.map(({ key, label }) => <button key={key} type="button" onClick={() => update(key, '')} aria-label={`Убрать фильтр: ${label}`} className="inline-flex h-7 max-w-full items-center gap-1 rounded-full border border-border bg-muted/40 pl-3 pr-2 text-xs text-foreground/90 transition-colors hover:bg-muted">
          <span className="truncate">{label}</span><X className="size-3.5 shrink-0 text-muted-foreground" />
        </button>)}
        <Button variant="link" size="xs" className="h-7 px-1.5 text-muted-foreground" onClick={reset}>Сбросить всё</Button>
      </div>}
      {catalog.projectsFailed && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm"><span>Не удалось загрузить проекты для фильтра</span><Button variant="outline" size="sm" onClick={catalog.refresh}>Повторить</Button></div>}
      <ResearchList variant="rows" surveys={list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)} loading={catalog.surveysLoading} failed={catalog.surveysFailed} onRetry={catalog.refresh} />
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
