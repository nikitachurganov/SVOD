import { useEffect, useState } from 'react';
import { Tag } from '@/components/ui/tag';
import { statusTone } from '@/shared/ui/statusTone';
import { Collapse } from '@/components/ui/display';
import { Select } from '@/components/ui/fields/select';
import { Stethoscope } from 'lucide-react';
import { SURVEY_STATUS_LABEL } from '../../pages/surveyStatus';
import { adminErrorText, diagnoseSurvey, diagnosticSurveys } from '../../shared/api/admin.api';
import { AppButton } from '../../shared/ui/AppButton';
import type { AdminEvent, DiagnosticReport, DiagnosticSurvey } from '../../types/admin';
import { formatDateTime, TEAM_ROLE_LABELS } from './adminLabels';

const steps = {
  access: 'Доступ к опросу',
  responses: 'Ответы',
  analytics: 'Аналитика',
  csv: 'Выгрузка CSV',
};
const states = {
  ok: ['success', 'В норме'],
  blocked: ['warning', 'Ограничение'],
  error: ['error', 'Ошибка'],
};
const muted = { color: 'var(--app-text-secondary)', fontSize: 13 };

type Props = { actions?: React.ReactNode; userId: string; onEvent: (event: AdminEvent) => void };

function DiagnosticPanel({ userId, onEvent }: Props) {
  const [query, setQuery] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [list, setList] = useState<{ surveys: DiagnosticSurvey[]; error?: string }>();
  const [selected, setSelected] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<DiagnosticReport>();
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      diagnosticSurveys(userId, query, controller.signal).then((surveys) => {
        if (!controller.signal.aborted) setList({ surveys });
      }).catch((err) => {
        if (!controller.signal.aborted) {
          setList({ surveys: [], error: adminErrorText(err, 'Не удалось получить список опросов.') });
        }
      });
    }, query ? 250 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [userId, query, attempt]);

  const surveys = list?.surveys ?? [];
  const survey = surveys.find((item) => item.id === selected) ?? surveys[0];
  const run = async () => {
    if (!survey || busy) return;
    setBusy(true);
    setError('');
    setReport(undefined);
    try {
      const result = await diagnoseSurvey(userId, survey.id);
      setReport(result);
      if (result.event) onEvent(result.event);
    } catch (err) {
      setError(adminErrorText(err, 'Не удалось завершить проверку. Повторите попытку.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: 'var(--space-12px)', gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <div style={muted}>
        Проверка учитывает права пользователя и не меняет его данные. Каждый запуск попадает в журнал.
      </div>
      {list?.error ? <div role="alert">{list.error}</div> : (
        <Select
          aria-label="Опрос для диагностики"
          placeholder={list ? 'Найти опрос, проект или команду' : 'Загружаем опросы…'}
          showSearch={{ filterOption: false, onSearch: (value) => {
            if (value === query) return;
            setQuery(value);
            setList(undefined);
            setReport(undefined);
            setError('');
          } }}
          disabled={busy}
          loading={!list}
          value={survey?.id}
          optionLabelProp="title"
          options={surveys.map((item) => ({
            value: item.id,
            title: item.name,
            label: <div>
              <div>{item.name}</div>
              <div style={muted}>{item.team_name} / {item.project_name} · {SURVEY_STATUS_LABEL[item.status]}</div>
            </div>,
          }))}
          onChange={(id) => {
            setSelected(id);
            setReport(undefined);
            setError('');
          }}
          notFoundContent={list ? 'Опросы не найдены' : 'Поиск…'}
        />
      )}
      {surveys.length === 100 && <div style={muted}>Показаны первые 100 опросов. Уточните поиск.</div>}
      {survey && (
        <div style={{ overflowWrap: 'anywhere' }}>
          <div>{survey.team_name} / {survey.project_name}</div>
          <div style={muted}>{TEAM_ROLE_LABELS[survey.role] ?? survey.role} · {SURVEY_STATUS_LABEL[survey.status]}</div>
        </div>
      )}
      {error && <div role="alert">{error}</div>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-8px)' }}>
        {survey && <AppButton type="primary" loading={busy} onClick={() => void run()}>
          {report ? 'Повторить проверку' : 'Запустить проверку'}
        </AppButton>}
        {(list?.error || error) && <AppButton onClick={() => {
          setError('');
          setList(undefined);
          setAttempt((n) => n + 1);
        }}>Обновить список</AppButton>}
      </div>
      {report && report.survey.id === survey?.id && (
        <div aria-live="polite">
          <div style={muted}>Проверка от {formatDateTime(report.checked_at)}</div>
          {report.checks.map((check) => (
            <div key={check.key} style={{ padding: 'var(--space-8px) 0', borderBottom: '1px solid var(--app-border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-8px)' }}>
                <strong style={{ marginRight: 'auto' }}>{steps[check.key]}</strong>
                <span style={muted}>{check.elapsed_ms} мс</span>
                <Tag tone={statusTone(states[check.status][0])}>{states[check.status][1]}</Tag>
              </div>
              <div style={muted}>{check.message}</div>
            </div>
          ))}
          {report.checks.every((check) => check.status === 'ok') && (
            <p style={muted}>Серверные проверки прошли. Сохранение файла на устройстве не проверялось. Уточните время сбоя, браузер и текст ошибки.</p>
          )}
        </div>
      )}
    </div>
  );
}

export function AdminDiagnostics(props: Props) {
  return (
    <>
    {props.actions}
    <Collapse
      style={{ marginBottom: 'var(--space-16px)' }}
      items={[{
        key: 'diagnostics',
        label: <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-8px)' }}>
          <Stethoscope size={16} aria-hidden />Проверка опроса
        </span>,
        children: <DiagnosticPanel key={props.userId} {...props} />,
      }]}
    />
    </>
  );
}
