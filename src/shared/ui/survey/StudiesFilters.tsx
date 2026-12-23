import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { SURVEY_STATUS_LABEL } from '@/pages/surveyStatus';
import type { SurveyProject } from '../../api/surveys.api';
import type { ResearchFilters } from '../../utils/surveyCatalog';
import type { FieldSize } from '../fieldSize';
import { ResearchSearchField } from './ResearchSearchField';

const ALL_PROJECTS = '__all';
const FILTER_CONTENT_CLASS = 'w-(--radix-select-trigger-width) min-w-0';

interface Props {
  size?: FieldSize;
  filters: Pick<ResearchFilters, 'type' | 'query' | 'project' | 'status'>;
  projects: Pick<SurveyProject, 'id' | 'name'>[];
  onChange: (key: 'type' | 'q' | 'project' | 'status', value: string) => void;
}

export function StudiesFilters({ size, filters, projects, onChange }: Props) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <ResearchSearchField
        id="studies-filter-query"
        size={size === 'large' ? 'lg' : size === 'small' ? 'sm' : 'md'}
        background="gray"
        placeholder="Введите название теста..."
        value={filters.query}
        onChange={(value) => onChange('q', value)}
        className="w-full sm:w-[280px]"
      />
      <div role="group" aria-label="Фильтры тестов" className="ms-auto grid w-full grid-cols-3 gap-2 sm:max-w-[520px]">
        <Select value={filters.type || 'all'} onValueChange={(v) => onChange('type', v === 'all' ? '' : v)}>
          <SelectTrigger size={size} aria-label="Тип теста" background="gray" className="w-full min-w-0"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Все типы</SelectItem>
            <SelectItem value="survey">Опросы</SelectItem>
            <SelectItem value="screens">Экраны</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filters.project} onValueChange={(value) => onChange('project', value === ALL_PROJECTS ? '' : value)}>
          <SelectTrigger size={size} id="studies-filter-project" aria-label="Проект" background="gray" className="w-full min-w-0">
            <SelectValue placeholder="Проект" />
          </SelectTrigger>
          <SelectContent position="popper" align="start" className={FILTER_CONTENT_CLASS}>
            <SelectItem value={ALL_PROJECTS}>Все проекты</SelectItem>
            {projects.map(({ id, name }) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filters.status === 'all' ? '' : filters.status} onValueChange={(value) => onChange('status', value === 'all' ? '' : value)}>
          <SelectTrigger size={size} id="studies-filter-status" aria-label="Статус" background="gray" className="w-full min-w-0">
            <SelectValue placeholder="Статус" />
          </SelectTrigger>
          <SelectContent position="popper" align="end" className={FILTER_CONTENT_CLASS}>
            <SelectItem value="all">Все, кроме архива</SelectItem>
            {Object.entries(SURVEY_STATUS_LABEL).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
