import { AppCard } from '@/shared/ui/AppCard';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { useEffect, useState } from 'react';
import { getSurveyExternalAnalyses, type ExternalAnalysis } from '../../api/surveys.api';
import { formatDateTime } from './surveyFormat';

export function SurveyExternalAnalyses({ surveyId }: { surveyId: string }) {
  const [analyses, setAnalyses] = useState<ExternalAnalysis[]>([]);
  const [offset, setOffset] = useState(0);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    getSurveyExternalAnalyses(surveyId, offset, controller.signal).then(({ items, next_offset }) => {
      if (controller.signal.aborted) return;
      setAnalyses((current) => offset ? [...current, ...items.filter((item) => !current.some(({ id }) => id === item.id))] : items);
      setNextOffset(next_offset);
      setLoading(false);
    }).catch(() => {
      if (controller.signal.aborted) return;
      setError(true);
      setLoading(false);
    });
    return () => controller.abort();
  }, [offset, surveyId]);

  if (!analyses.length && !error) return null;

  return (
    <div className="flex flex-col" style={{ gap: 12, marginTop: 'var(--space-24px)' }}>
      <h3 className="survey-section-title">Внешний анализ</h3>
      {error && <Alert type="error" showIcon message="Не удалось загрузить сохранённые отчёты." />}
      {analyses.map((analysis) => (
        <AppCard key={analysis.id} title={analysis.title}>
          <span className="text-[var(--app-text-secondary)]">
            {analysis.client_name} · {formatDateTime(analysis.created_at)}
          </span>
          <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', marginTop: 'var(--space-12px)', marginBottom: 0 }}>
            {analysis.body}
          </p>
        </AppCard>
      ))}
      {nextOffset !== null && !error && (
        <Button loading={loading} onClick={() => { setLoading(true); setOffset(nextOffset); }}>Ещё отчёты</Button>
      )}
    </div>
  );
}
