import { Drawer } from '@/components/ui/drawer';
import { useEffect, useState } from 'react';
import { Loading } from '@/shared/ui/Loading';
import { IconButton } from '@/components/ui/icon-button';
import { Tag } from '@/components/ui/tag';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import axios from 'axios';

import {
  getSurveyResponseDetail,
  type SurveyQuestion,
  type SurveyResponseDetail,
} from '../../api/surveys.api';
import {
  QUALITY_STATUS_LABEL,
  formatAnswer,
  formatDateTime,
  formatDuration,
} from './surveyFormat';

type Loaded = { key: string; data: SurveyResponseDetail | null; notFound: boolean };

/** The answer as separate items: a multiple choice is a list, anything else one text */
const answerItems = (question: SurveyQuestion, value: unknown): string[] => {
  const labels = new Map(question.options.map((option) => [option.id, option.label]));
  const values = Array.isArray(value) ? value : [value];
  return values
    .map((item) => formatAnswer(labels, item))
    .filter((text): text is string => text !== null);
};

interface SurveyResponseDrawerProps {
  surveyId: string;
  /** null — the drawer is closed */
  responseId: string | null;
  onClose: () => void;
  onNavigate: (responseId: string) => void;
  /** Where the response comes from; by default the survey's own route (the administrator passes his) */
  load?: (surveyId: string, responseId: string) => Promise<SurveyResponseDetail>;
}

/** One submission: every question of the form the respondent saw, with the answer given */
export const SurveyResponseDrawer = ({
  surveyId,
  responseId,
  onClose,
  onNavigate,
  load = getSurveyResponseDetail,
}: SurveyResponseDrawerProps) => {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const key = responseId ? `${surveyId}|${responseId}` : null;

  useEffect(() => {
    if (!key || !responseId) return;
    let cancelled = false;
    load(surveyId, responseId)
      .then((data) => {
        if (!cancelled) setLoaded({ key, data, notFound: false });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const notFound = axios.isAxiosError(err) && err.response?.status === 404;
        setLoaded({ key, data: null, notFound });
      });
    return () => {
      cancelled = true;
    };
  }, [key, surveyId, responseId, load]);

  const current = loaded && loaded.key === key ? loaded : null;
  const detail = current?.data ?? null;
  // Questions a remark is about get a marker, so the reason can be matched with the answer
  const remarked = new Set(detail?.quality_reasons.flatMap((reason) => reason.field_ids) ?? []);

  const title = detail ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4px)' }}>
      <span>Ответ №{detail.number}</span>
      <span style={{ display: 'flex', gap: 'var(--space-8px)', alignItems: 'center', flexWrap: 'wrap', fontSize: 'var(--text-xs)', fontWeight: 400 }}>
        <span>{formatDateTime(detail.submitted_at)}</span>
        <span style={{ color: 'var(--app-text-secondary)' }}>
          · заполнение {formatDuration(detail.duration_seconds)}
        </span>
        {detail.quality_status !== 'ok' && <Tag tone="warning">
          {QUALITY_STATUS_LABEL[detail.quality_status]}
        </Tag>}
      </span>
    </div>
  ) : (
    'Ответ респондента'
  );

  return (
    <Drawer
      open={responseId !== null}
      onClose={onClose}
      size={640}
      title={title}
      extra={
        <div className="sv-ui flex shrink-0 gap-1">
          <IconButton
            variant="outline" size="sm"
            aria-label="Предыдущий ответ"
            title="Предыдущий (получен раньше)"
            disabled={!detail?.prev_id}
            onClick={() => detail?.prev_id && onNavigate(detail.prev_id)}
          ><ChevronLeft aria-hidden="true" /></IconButton>
          <IconButton
            variant="outline" size="sm"
            aria-label="Следующий ответ"
            title="Следующий (получен позже)"
            disabled={!detail?.next_id}
            onClick={() => detail?.next_id && onNavigate(detail.next_id)}
          ><ChevronRight aria-hidden="true" /></IconButton>
        </div>
      }
    >
      {current === null && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 'var(--space-32px)' }}>
          <Loading />
        </div>
      )}

      {current !== null && detail === null && (
        <Alert
          type="error"
          showIcon
          message={current.notFound ? 'Ответ не найден' : 'Не удалось загрузить ответ'}
          description={
            current.notFound
              ? 'Возможно, он относится к другому опросу или ссылка устарела.'
              : 'Попробуйте закрыть окно и открыть ответ ещё раз.'
          }
        />
      )}

      {detail && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-16px)' }}>
          {detail.quality_reasons.length > 0 && (
            <Alert
              type={detail.quality_status === 'flagged' ? 'warning' : 'info'}
              showIcon
              message={
                detail.quality_status === 'flagged'
                  ? 'По ответу есть замечания'
                  : 'Ответ стоит проверить'
              }
              description={
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8px)' }}>
                  {detail.quality_reasons.map((reason) => (
                    <div key={reason.code}>
                      <strong>{reason.title}.</strong> {reason.explanation}
                    </div>
                  ))}
                  <span style={{ fontSize: 'var(--text-xs)', color: 'var(--app-text-secondary)' }}>
                    Ответ сохранён полностью и показан ниже, он не удалён.
                  </span>
                </div>
              }
            />
          )}

          <ol className="survey-form-outline__list">
            {detail.questions.map((question) => {
              const items = answerItems(question, detail.answers[question.id]);
              return (
                <li
                  key={question.id}
                  className="survey-form-outline__row"
                >
                  <div className="min-w-0">
                  <div className="survey-form-outline__label" style={{ color: 'var(--app-text-secondary)' }}>{question.label}</div>
                  {remarked.has(question.id) && <div className="text-xs text-muted-foreground">См. замечание выше</div>}
                  {items.length === 0 ? (
                    <div style={{ color: 'var(--app-text-secondary)', fontStyle: 'italic' }}>
                      Вопрос пропущен
                    </div>
                  ) : items.length > 1 ? (
                    <ul style={{ margin: 0, paddingLeft: 18 }}>
                      {items.map((item, itemIndex) => (
                        <li key={itemIndex} style={{ wordBreak: 'break-word' }}>
                          {item}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{items[0]}</div>
                  )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </Drawer>
  );
};
