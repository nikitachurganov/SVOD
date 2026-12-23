import { Drawer } from '@/components/ui/drawer';
import { useEffect, useState } from 'react';
import { LoadingBlock } from '@/shared/ui/Loading';
import { PageControls } from '@/shared/ui/PageControls';
import { Tag } from '@/components/ui/tag';
import { statusTone } from '@/shared/ui/statusTone';
import { Switch } from '@/components/ui/fields/choices';
import { ChevronDown, ChevronRight, Folder, ListChecks } from 'lucide-react';
import { AppButton } from '@/shared/ui/AppButton';
import { ResearchStatus } from '@/shared/ui/survey/ResearchStatus';
import './admin-user.css';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import {
  adminErrorText,
  getAdminSurveyResponse,
  listAdminSurveyResponses,
  listAdminUserSurveys,
} from '../../shared/api/admin.api';
import { pluralizeResponses } from '../../pages/surveyStatus';
import { SurveyResponseDrawer } from '../../shared/ui/survey/SurveyResponseDrawer';
import {
  QUALITY_STATUS_COLOR,
  QUALITY_STATUS_LABEL,
  formatDateTime,
  formatDuration,
} from '../../shared/ui/survey/surveyFormat';
import type { AdminResponseItem, AdminResponsesPage, AdminSurveyItem } from '../../types/admin';

const muted = { color: 'var(--app-text-secondary)' } as const;

const RESPONSES_PAGE = 25;

/** What the survey says about who answered it: how many browsers, how many responses are known */
const respondentsTitle = (data: AdminResponsesPage | null): string => {
  if (!data?.identified) return 'Почему у ответов нет кода браузера?';
  return `По всему опросу · Браузеров: ${data.respondents} · Ответов с кодом: ${data.identified}`;
};

/** The responses of one survey: when they came, how long they took, what was said */
const SurveyResponsesPanel = ({
  survey,
  onClose,
}: {
  survey: AdminSurveyItem | null;
  onClose: () => void;
}) => {
  const [page, setPage] = useState(1);
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [loaded, setLoaded] = useState<{ key: string; data: AdminResponsesPage | null; error: string | null } | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const surveyId = survey?.id ?? null;
  const key = surveyId ? `${surveyId}|${page}|${flaggedOnly}` : null;

  useEffect(() => {
    if (!surveyId || !key) return;
    let cancelled = false;
    listAdminSurveyResponses(surveyId, {
      limit: RESPONSES_PAGE,
      offset: (page - 1) * RESPONSES_PAGE,
      flagged: flaggedOnly ? true : undefined,
    })
      .then((data) => {
        if (!cancelled) setLoaded({ key, data, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoaded({ key, data: null, error: adminErrorText(err, 'Не удалось загрузить ответы') });
      });
    return () => {
      cancelled = true;
    };
  }, [surveyId, key, page, flaggedOnly]);

  const current = loaded && loaded.key === key ? loaded : null;
  const data = current?.data ?? null;
  const error = current?.error ?? null;
  const loading = current === null;

  return (
    <>
      <Drawer
        open={survey !== null}
        onClose={onClose}
        size={600}
        title={survey ? `Ответы: ${survey.name}` : 'Ответы'}
      >
        <div className="admin-response-list">
          <div className="admin-response-filter">
            <Switch
              checked={flaggedOnly}
              aria-label="Только с замечаниями"
              onChange={(value) => {
                setFlaggedOnly(value);
                setPage(1);
              }}
            />
            Только с замечаниями{data && ` (${data.flagged})`}
          </div>
          {error && <Alert type="error" showIcon title="Не удалось загрузить ответы" description={error} />}
          {loading && <LoadingBlock />}
          {data && (
            <>
              {data.items.length > 0 ? (
                <>
                  <details className="admin-user-section">
                    <summary>{respondentsTitle(data)}<ChevronDown size={16} aria-hidden /></summary>
                    <div style={muted}>
                      Код относится к браузеру. У одного человека может быть несколько кодов, а у нескольких
                      людей за общим компьютером — один. При отключённом отслеживании кода нет.
                    </div>
                  </details>
                  {data.items.map((row) => (
                    <ResponseRow key={row.id} row={row} onOpen={() => setOpenId(row.id)} />
                  ))}
                </>
              ) : (
                <div style={muted}>{flaggedOnly ? 'Нет ответов с замечаниями' : 'Ответов пока нет'}</div>
              )}
              <PageControls
                size="small"
                current={page}
                pageSize={RESPONSES_PAGE}
                total={data.total}
                hideOnSinglePage
                onChange={setPage}
              />
            </>
          )}
        </div>
      </Drawer>
      {surveyId ? (
        <SurveyResponseDrawer
          surveyId={surveyId}
          responseId={openId}
          onClose={() => setOpenId(null)}
          onNavigate={setOpenId}
          load={getAdminSurveyResponse}
        />
      ) : null}
    </>
  );
};

function ResponseRow({ row, onOpen }: { row: AdminResponseItem; onOpen: () => void }) {
  const notes = [
    row.respondent_code,
    row.repeats_in_survey > 1 && `${row.repeats_in_survey} раза в этом опросе`,
    row.other_surveys > 0 && `ещё в опросах: ${row.other_surveys}`,
  ].filter(Boolean);
  return (
    <button className="admin-response-row" type="button" onClick={onOpen}>
      <span className="admin-response-heading">
        <strong>Ответ №{row.number}</strong>
        <span>{formatDateTime(row.submitted_at)} · {formatDuration(row.duration_seconds)}</span>
        {row.quality_status !== 'ok' && (
          <Tag tone={statusTone(QUALITY_STATUS_COLOR[row.quality_status])}>{QUALITY_STATUS_LABEL[row.quality_status]}</Tag>
        )}
        <ChevronRight size={16} aria-hidden />
      </span>
      {row.preview.slice(0, 2).map((item, index) => (
        <span key={index} className="admin-response-preview">
          <span style={muted}>{item.label} </span>{item.text}
        </span>
      ))}
      {notes.length > 0 && <small style={muted}>{notes.join(' · ')}</small>}
    </button>
  );
}

function SurveyCard({ survey, onResponses }: { survey: AdminSurveyItem; onResponses: () => void }) {
  const notes = [
    survey.last_response_at && `Последний ответ ${formatDateTime(survey.last_response_at)}`,
    survey.identified_count > 0 && `Браузеров: ${survey.respondents_count}`,
    survey.respondents_count < survey.identified_count && 'есть повторы',
    survey.demo_count > 0 && `Тестовых: ${survey.demo_count}`,
    survey.locked_count > 0 && `Сверх квоты: ${survey.locked_count}`,
  ].filter(Boolean);
  const location = [survey.team_name, survey.project_name].filter(Boolean).join(' / ');
  return (
    <details className="admin-survey-card">
      <summary>
        <span className="admin-survey-title">
          <strong>{survey.name || 'Без названия'}</strong>
          {location && <small><Folder size={13} aria-hidden />{location}</small>}
        </span>
        <span className="admin-survey-stats">
          <ResearchStatus status={survey.status} />
          <span>Вопросов: {survey.questions_count}</span>
          <span>{pluralizeResponses(survey.responses_count)}</span>
        </span>
        <ChevronDown size={16} aria-hidden />
      </summary>
      <div className="admin-survey-content">
        <div className="admin-survey-toolbar">
          <strong>Вопросы</strong>
          <AppButton size="small" onClick={onResponses} disabled={survey.responses_count <= survey.locked_count}>
            Ответы
          </AppButton>
        </div>
        {survey.question_labels?.length ? (
          <ol>
            {survey.question_labels.map((label, index) => <li key={index}>{label}</li>)}
          </ol>
        ) : (
          <span style={muted}>{survey.questions_count ? 'Список вопросов недоступен' : 'Вопросов пока нет'}</span>
        )}
        {notes.length > 0 && <small style={muted}>{notes.join(' · ')}</small>}
      </div>
    </details>
  );
}

export const AdminUserSurveys = ({ userId }: { userId: string }) => {
  const [loaded, setLoaded] = useState<{ userId: string; items: AdminSurveyItem[] | null; error: string | null } | null>(null);
  const [selected, setSelected] = useState<AdminSurveyItem | null>(null);

  useEffect(() => {
    let cancelled = false;
    listAdminUserSurveys(userId)
      .then((items) => {
        if (!cancelled) setLoaded({ userId, items, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoaded({ userId, items: null, error: adminErrorText(err, 'Не удалось загрузить опросы') });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const current = loaded && loaded.userId === userId ? loaded : null;
  const items = current?.items ?? null;
  const error = current?.error ?? null;

  if (error) {
    return <Alert type="error" showIcon title="Не удалось загрузить опросы" description={error} />;
  }
  if (!items) return <LoadingBlock rows={6} />;

  if (!items.length) {
    return (
      <div className="admin-surveys-empty">
        <ListChecks size={28} aria-hidden />
        <span>У пользователя пока нет опросов</span>
      </div>
    );
  }
  return (
    <div className="admin-surveys">
      {items.map((survey) => (
        <SurveyCard key={survey.id} survey={survey} onResponses={() => setSelected(survey)} />
      ))}
      <SurveyResponsesPanel key={selected?.id ?? 'none'} survey={selected} onClose={() => setSelected(null)} />
    </div>
  );
};
