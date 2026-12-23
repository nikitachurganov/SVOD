import { useId } from 'react';
import { DatePicker } from '@/components/ui/pickers';
import { Input } from '@/components/ui/fields/text';
import { Select } from '@/components/ui/fields/select';
import dayjs from 'dayjs';
import 'dayjs/locale/ru';
import { CalendarDays, ChevronDown } from 'lucide-react';
import { channels, events } from './auditLabels';
import { options } from './labels';
import './support.css';
import './audit.css';

const dateFormat = 'YYYY-MM-DD';
const actionOptions = options(events);
const channelOptions = options(channels);

function readDate(value?: string) {
  const date = value && dayjs(value);
  return date && date.format(dateFormat) === value ? date : null;
}

type Props = {
  filters: Record<string, string | undefined>;
  onChange: (changes: Record<string, string | undefined>) => void;
  extended: boolean;
};

export function AuditFilters({ filters, onChange, extended }: Props) {
  const id = useId();
  const start = readDate(filters.start);
  const end = readDate(filters.end);
  const text = (key: string, label: string) => (
    <label>
      {label}
      <Input allowClear onClear={() => onChange({ [key]: undefined })} value={filters[key] ?? ''} onChange={(e) => onChange({ [key]: e.target.value })} />
    </label>
  );
  const select = (key: 'event' | 'channel', label: string) => (
    <div className="audit-filter">
      <label htmlFor={id + key}>{label}</label>
      <Select
        id={id + key}
        allowClear onClear={() => onChange({ [key]: undefined })}
        placeholder="Все"
        suffixIcon={<ChevronDown size={16} />}
        showSearch={key === 'event' ? { optionFilterProp: 'label' } : false}
        popupMatchSelectWidth={key !== 'event'}
        notFoundContent="Действия не найдены"
        options={key === 'event' ? actionOptions : channelOptions}
        value={filters[key] || undefined}
        onChange={(value) => onChange({ [key]: value })}
      />
    </div>
  );
  const date = (key: 'start' | 'end', label: string) => (
    <div className="audit-filter">
      <label htmlFor={id + key}>{label}</label>
      <DatePicker
        id={id + key}
        placeholder="дд.мм.гггг"
        format="DD.MM.YYYY"
        suffixIcon={<CalendarDays size={16} />}
        value={key === 'start' ? start : end}
        minDate={key === 'end' ? start ?? undefined : undefined}
        maxDate={key === 'start' ? end ?? undefined : undefined}
        onChange={(value) => onChange({ [key]: value?.format(dateFormat) })}
      />
    </div>
  );
  return (
    <div className="support-filters audit-filters">
      {text('search', 'Имя, ID или № заявки')}
      {select('event', 'Действие')}
      {select('channel', 'Канал')}
      {date('start', 'С даты, мск')}
      {date('end', 'По дату, мск')}
      {extended && (
        <div className="support-filters audit-extra">
          {text('actor_id', 'ID исполнителя')}
          {text('customer_id', 'ID клиента')}
          {text('object_id', 'ID объекта')}
        </div>
      )}
    </div>
  );
}
