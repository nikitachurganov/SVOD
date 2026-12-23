import type { KeyboardEvent } from 'react';
import { Tag } from '@/components/ui/tag';
import { statusTone } from '@/shared/ui/statusTone';
import { ArrowRightOutlined } from '../materialIcons';
import { IS_CLASSIC } from '../../config/design';

import type { SurveyResponseItem } from '../../api/surveys.api';
import {
  QUALITY_STATUS_COLOR,
  QUALITY_STATUS_LABEL,
  formatDateTime,
  formatDuration,
  formatRelative,
} from './surveyFormat';

const shorten = (text: string, max: number): string =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;

interface ResponseCardProps {
  response: SurveyResponseItem;
  selected: boolean;
  onOpen: (responseId: string) => void;
}

/**
 * One respondent as a card: who and when, what they said in their own words, a few short answers.
 * The whole card opens the full answer.
 */
export const ResponseCard = ({ response, selected, onOpen }: ResponseCardProps) => {
  if (!IS_CLASSIC) return (
    <button type="button" onClick={() => onOpen(response.id)} aria-label={`Открыть ответ №${response.number}`} aria-current={selected ? 'true' : undefined}
      className="flex w-full min-w-0 flex-wrap items-center gap-x-5 gap-y-1 rounded-lg border-0 bg-fill px-5 py-3 text-left text-sm text-foreground transition-colors hover:bg-fill-hover active:bg-fill-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--button-focus-ring)]">
      <strong className="grow whitespace-nowrap font-medium">№{response.number}</strong>
      <span className="whitespace-nowrap text-muted-foreground"><span className="sr-only">Дата и время: </span>{formatDateTime(response.submitted_at)}</span>
      <span className="whitespace-nowrap text-muted-foreground"><span className="sr-only">Время заполнения: </span>{formatDuration(response.duration_seconds)}</span>
      <span className="whitespace-nowrap text-muted-foreground"><span className="sr-only">Качество: </span>{QUALITY_STATUS_LABEL[response.quality_status]}</span>
    </button>
  );
  const quote = response.preview.find((item) => item.kind === 'text');
  const values = response.preview.filter((item) => item.kind === 'value');
  const open = () => onOpen(response.id);
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      open();
    }
  };

  return (
    <article
      className={`survey-response survey-response--${response.quality_status}${selected ? ' is-selected' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={`Открыть ответ №${response.number}`}
      onClick={open}
      onKeyDown={onKeyDown}
    >
      <header className="survey-response__head">
        <span className="survey-response__avatar" aria-hidden="true">
          {response.number}
        </span>
        <div className="survey-response__who">
          <strong>Ответ №{response.number}</strong>
          <span title={formatDateTime(response.submitted_at)}>
            {formatRelative(response.submitted_at)} · заполнение {formatDuration(response.duration_seconds)}
          </span>
        </div>
        {response.quality_status !== 'ok' && (
          <Tag tone={statusTone(QUALITY_STATUS_COLOR[response.quality_status])} style={{ margin: 0 }}>
            {QUALITY_STATUS_LABEL[response.quality_status]}
          </Tag>
        )}
      </header>

      {quote && (
        <blockquote className="survey-response__quote">
          <p>{quote.text}</p>
          <cite title={quote.label}>{shorten(quote.label, 60)}</cite>
        </blockquote>
      )}

      {values.length > 0 && (
        <ul className="survey-response__chips">
          {values.map((item) => (
            <li key={item.label} title={`${item.label}: ${item.text}`}>
              <span>{shorten(item.label, 24)}</span>
              <strong>{shorten(item.text, 36)}</strong>
            </li>
          ))}
        </ul>
      )}

      {response.preview.length === 0 && (
        <p className="survey-response__empty">В этом ответе нет заполненных вопросов</p>
      )}

      <footer className="survey-response__more">
        Открыть ответ <ArrowRightOutlined aria-hidden="true" />
      </footer>
    </article>
  );
};
