import { ChevronDown, Copy, Globe, Send, Server, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import type { Audit } from '@/types/support';
import { channels, events, results } from './auditLabels';
import { stamp } from './labels';
import './audit.css';

const icons = { web: Globe, telegram: Send, worker: Server, provider: Wallet };
const done = new Set(['ok', 'applied', 'completed', 'succeeded', 'approved', 'refunded', 'reproduced']);
const failed = new Set([
  '403',
  '404',
  '410',
  'forbidden',
  'unbound',
  'failed',
  'grant_failed',
  'rejected',
  'provider_error',
  'wrong_payment',
  'no_account',
]);
const dateTime = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

function AuditEntry({ row: r }: { row: Audit }) {
  const Icon = icons[r.channel as keyof typeof icons] ?? Server;
  const title = events[r.event] ?? 'Другое действие';
  const tone =
    failed.has(r.result) || r.result.includes('mismatch') ? 'error' : done.has(r.result) ? 'success' : 'neutral';
  const actor = r.actor_name || (r.actor_id ? 'Аккаунт удалён' : 'Система');
  const customer = r.customer_name || (r.customer_id ? 'Аккаунт удалён' : '—');
  const ref = r.event.startsWith('view.') && !['view.start', 'view.end', 'view.denied'].includes(r.event);
  const fields = [
    ['Дата и время', stamp(r.created_at)],
    ['Событие', r.event],
    ['Код результата', r.result],
    ['ID исполнителя', r.actor_id],
    ['ID клиента', r.customer_id],
    ['ID объекта', r.object_id],
    ['ID запроса', r.request_id],
    [ref ? 'ID ресурса' : 'Основание', r.reason],
    ['Заметка', r.note],
  ];
  return (
    <details className="audit-entry">
      <summary className="audit-grid">
        <time dateTime={r.created_at} title={stamp(r.created_at)}>
          {dateTime.format(new Date(r.created_at))}
        </time>
        <span className="audit-action">
          {title}
          {r.ticket_number && <small>Заявка №В-{r.ticket_number}</small>}
        </span>
        <span className="audit-actor">
          <span>Исполнитель</span>
          {actor}
        </span>
        <span className="audit-customer">
          <span>Клиент</span>
          {customer}
        </span>
        <span className="audit-channel">
          <Icon size={15} aria-hidden />
          {channels[r.channel] ?? r.channel}
        </span>
        <span className="audit-result" data-tone={tone}>
          {results[r.result] ?? 'Подробнее'}
        </span>
        <ChevronDown className="audit-chevron" size={17} aria-hidden />
      </summary>
      <dl>
        {fields.map(
          ([label, value]) =>
            value && (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  {value}
                  {label?.startsWith('ID ') && (
                    <button
                      type="button"
                      title={'Скопировать ' + label}
                      aria-label={'Скопировать ' + label}
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(value);
                          toast.success('ID скопирован');
                        } catch {
                          toast.error('Не удалось скопировать ID');
                        }
                      }}
                    >
                      <Copy size={14} aria-hidden />
                    </button>
                  )}
                </dd>
              </div>
            ),
        )}
      </dl>
    </details>
  );
}

export function AuditLog({ rows }: { rows: Audit[] }) {
  return (
    <section className="audit-log" aria-label="Журнал действий">
      <div className="audit-grid audit-heading" aria-hidden="true">
        <span>Время, мск</span>
        <span>Действие</span>
        <span>Исполнитель</span>
        <span>Клиент</span>
        <span>Канал</span>
        <span>Результат</span>
      </div>
      {rows.map((r) => (
        <AuditEntry row={r} key={r.id} />
      ))}
    </section>
  );
}
