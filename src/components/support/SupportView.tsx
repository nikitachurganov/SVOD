import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ExternalLink } from 'lucide-react';
import { bindSupportSession, diagnosticTeam, SUPPORT_STOP } from '@/shared/lib/diagnosticAccess';
import { OptionsSelect } from '@/shared/ui/OptionsSelect';
import { LoadingBlock } from '@/shared/ui/Loading';
import { Tag } from '@/components/ui/tag';
import { Checkbox } from '@/components/ui/fields/choices';
import { Input } from '@/components/ui/fields/text';
import { isAxiosError } from 'axios';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { AppModal as Modal } from '@/shared/ui/AppModal';
import { SurveyFormTab } from '@/shared/ui/survey/SurveyFormTab';
import { pagesPayloadToInstances } from '@/shared/api/forms.api';
import { PreviewField } from '@/shared/ui/form-builder/FormPreviewModal';
import { FormProvider } from '@/shared/hooks/FormProvider';
import { useFormStore } from '@/shared/hooks/useFormStore';
import { surveyPath, leafFields, questionLogic } from '@/shared/survey-logic/surveyLogic';
import { endView, readView, startView } from '@/shared/api/admin.api';
import { SURVEY_STATUS_LABEL } from '@/pages/surveyStatus';
import { TEAM_ROLE_LABELS, LIMIT_LABELS } from '@/components/admin/adminLabels';
import type { Projection, ViewSession } from '@/types/support';
import { options, paymentStates, product, rub, stamp } from './labels';
import './support.css';

export function LaunchView({ id }: { id: string }) {
  const [error, setError] = useState('');
  function launch() {
    setError('');
    const tab = window.open('/support-view#/surveys', '_blank');
    if (!tab) {
      setError('Разрешите открыть вкладку просмотра');
      return;
    }
    const listener = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== tab || e.data !== 'svod-ready') return;
      window.removeEventListener('message', listener);
      tab.postMessage({ kind: 'support', id, reason: 'Воспроизведение проблемы в интерфейсе клиента' }, location.origin);
    };
    window.addEventListener('message', listener);
    setTimeout(() => window.removeEventListener('message', listener), 20000);
  }
  return (
    <div>
      <Button size="small" icon={<ExternalLink size={16} aria-hidden />} onClick={launch}>
        Диагностический доступ
      </Button>
      {error && <div role="alert">{error}</div>}
    </div>
  );
}

function LogicSummary({ survey }: { survey: NonNullable<Projection['survey']> }) {
  const fields = survey.pages.flatMap((page) => leafFields(page.fields));
  const target = (id?: string) =>
    id === 'end' ? 'завершить опрос' : survey.pages.find((p) => p.id === id)?.title || 'следующая страница';
  const operator = {
    eq: 'равно',
    neq: 'не равно',
    contains: 'содержит',
    gt: 'больше',
    lt: 'меньше',
    answered: 'есть ответ',
    empty: 'нет ответа',
  };
  function explain(rule: import('@/shared/survey-logic/surveyLogic').Rule) {
    return rule.conditions
      .map((c) => {
        const f = fields.find((item) => item.id === c.fieldId);
        const option = f?.options?.find((o) => typeof o === 'object' && o.id === c.value);
        return [
          f?.label || 'Вопрос',
          operator[c.operator],
          typeof option === 'object' ? option.label : c.value,
        ].join(' ');
      })
      .join(rule.match === 'any' ? ' или ' : ' и ');
  }
  return (
    <details>
      <summary>Логика и переходы</summary>
      {survey.pages.map((p, i) => (
        <section className="support-card" key={p.id}>
          <strong>{p.title || 'Страница ' + (i + 1)}</strong>
          <p>
            {p.ending
              ? 'Экран завершения'
              : 'По умолчанию — ' +
                (p.next
                  ? target(p.next)
                  : i === survey.pages.length - 1
                    ? 'завершить опрос'
                    : 'следующая страница')}
          </p>
          {leafFields(p.fields).map((f) => {
            const logic = questionLogic(f);
            if (!logic.show.length && !logic.branches.length && !logic.fallback) return null;
            return (
              <div key={f.id}>
                <strong>{f.label}</strong>
                {logic.show.map((rule, index) => (
                  <div key={index}>Показать, если {explain(rule)}</div>
                ))}
                {logic.branches.map((b, index) => (
                  <div key={index}>
                    Если {explain(b)} → {target(b.target)}
                  </div>
                ))}
                {logic.fallback && <div>Иначе → {target(logic.fallback)}</div>}
              </div>
            );
          })}
        </section>
      ))}
    </details>
  );
}

function Preview({ survey }: { survey: NonNullable<Projection['survey']> }) {
  const store = useFormStore();
  const pages = useMemo(() => pagesPayloadToInstances(survey.pages), [survey.pages]);
  const path = surveyPath(pages, store.values);
  return (
    <FormProvider store={store}>
      {pages.map((page, i) =>
        path.pages.includes(i) || path.ending === i ? (
          <section key={page.id} className="support-card support-stack">
            <h3>{page.title}</h3>
            {leafFields(page.fields)
              .filter((f) => path.shown.has(f.id) || path.ending === i)
              .map((f) =>
                f.type.startsWith('file_') || ['location', 'address', 'address_country_city'].includes(f.type) ? (
                  <div key={f.id}>{f.label} · Поле отключено в просмотре</div>
                ) : (
                  <PreviewField key={f.id} field={f} />
                ),
              )}
          </section>
        ) : null,
      )}
      <Button disabled>Отправка недоступна в просмотре</Button>
    </FormProvider>
  );
}

type Route = {
  resource: 'surveys' | 'profile' | 'survey' | 'results';
  organization_id?: string;
  survey_id?: string;
  project_id?: string;
  exclude_flagged?: boolean;
};

function Viewer({ session: s, stop, children }: { session: ViewSession; stop: () => void; children: ReactNode }) {
  const [summary, showSummary] = useState(false);
  const [route, go] = useState<Route>({ resource: 'surveys' });
  const [data, set] = useState<Projection>();
  const [error, setError] = useState('');
  const [report, setReport] = useState('');
  const [result, setResult] = useState<string>();
  const [note, setNote] = useState('');
  const [preview, setPreview] = useState(false);
  const [deadline, setDeadline] = useState(() => performance.now() + 900000);
  const [left, time] = useState(900);
  const [rev, refresh] = useState(0);
  const [end, showEnd] = useState(false);
  useEffect(() => {
    let alive = true;
    let controller: AbortController;
    const load = () => {
      if (!alive) return;
      controller?.abort();
      const current = new AbortController();
      controller = current;
      const { resource, ...params } = route;
      const before = performance.now();
      readView(s, summary ? resource : 'session', summary ? params : {}, current.signal)
        .then((d) => {
          if (!alive || current.signal.aborted) return;
          setDeadline((v) => Math.min(v, before + Date.parse(d.expires_at) - Date.parse(d.server_time)));
          set(d);
          setError('');
        })
        .catch((e) => {
          if (!alive || current.signal.aborted) return;
          const status = isAxiosError(e) ? e.response?.status : 0;
          set(undefined);
          if (status === 410 || status === 401 || status === 403) {
            stop();
            return;
          }
          setError(String(status || 'network'));
        });
    };
    const check = () => {
      if (!document.hidden) load();
    };
    const changed = (e: StorageEvent) => {
      if (!e.key || e.key === 'access_token') stop();
    };
    const exit = () => {
      stop();
      void endView(s, {}).catch(() => {});
    };
    window.addEventListener(SUPPORT_STOP, exit);
    load();
    const tick = setInterval(check, 30000);
    window.addEventListener('focus', check);
    window.addEventListener('storage', changed);
    window.addEventListener('pagehide', exit);
    document.addEventListener('visibilitychange', check);
    return () => {
      alive = false;
      controller?.abort();
      clearInterval(tick);
      window.removeEventListener(SUPPORT_STOP, exit);
      window.removeEventListener('focus', check);
      window.removeEventListener('storage', changed);
      window.removeEventListener('pagehide', exit);
      document.removeEventListener('visibilitychange', check);
    };
  }, [s, route, rev, stop, summary]);
  useEffect(() => {
    const tick = setInterval(() => {
      const remaining = Math.ceil((deadline - performance.now()) / 1000);
      time(remaining);
      if (remaining <= 0) {
        void endView(s, {}).catch(() => {});
        stop();
      }
    }, 500);
    return () => clearInterval(tick);
  }, [deadline, s, stop]);
  function navigate(r: Route) {
    set(undefined);
    setPreview(false);
    setError('');
    setReport('');
    go(r);
  }
  async function finish() {
    try {
      await endView(s, { result, note });
      stop();
      window.opener?.focus();
      window.close();
    } catch {
      setReport('Не удалось записать результат. Повторите попытку.');
    }
  }
  async function copy() {
    const summary = {
      time: new Date().toISOString(),
      version: import.meta.env.VITE_APP_VERSION || new URL(import.meta.url).pathname.split('/').pop(),
      route: '/support-view/' + route.resource,
      team: data?.team_id ?? route.organization_id,
      object: route.survey_id ?? route.project_id,
      role: data?.role,
      plan: data?.plan?.code,
      balance: data?.balance,
      limits: data?.plan?.limits,
      error: error || undefined,
      request_id: data?.request_id,
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(summary, null, 2));
      setReport('Диагностика скопирована');
    } catch {
      setReport('Нет доступа к буферу обмена');
    }
  }
  const d = data;
  const team = summary ? d?.teams?.find((t) => t.id === d.team_id) : undefined;
  const home: Route = { resource: 'surveys', organization_id: d?.team_id };
  const survey = d?.survey;
  const totals = d?.results;
  return (
    <div className="support-view">
      <header className="support-row support-toolbar">
        <strong>
          Просмотр {d ? 'как ' + d.name : ''}{team ? ' · ' + team.name : ''} · Только чтение
        </strong>
        <span>
          Осталось {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
        </span>
        <Button size="small" onClick={() => {
          if (!summary) navigate({ resource: 'surveys', organization_id: diagnosticTeam.getItem() ?? undefined });
          showSummary(!summary);
        }}>
          {summary ? 'Вернуться в аккаунт' : 'Сводка'}
        </Button>
        <Button size="small" onClick={() => showEnd(true)}>
          Завершить просмотр
        </Button>
      </header>
      <div className="support-workspace" hidden={summary}>{children}</div>
      {summary && <div className="support-stack support-body">
        <div className="support-row">
          {d?.teams && (
            <OptionsSelect
              aria-label="Команда"
              style={{ width: 220 }}
              options={d.teams.map((t) => ({ value: t.id, label: t.name }))}
              value={d.team_id}
              onChange={(organization_id) => navigate({ resource: 'surveys', organization_id })}
            />
          )}
          <Button onClick={() => navigate(home)}>Опросы</Button>
          <Button onClick={() => navigate({ ...home, resource: 'profile' })}>Профиль и тарифы</Button>
          <Button onClick={copy}>Скопировать диагностику</Button>
        </div>
        {report && <div role="status">{report}</div>}
        {error ? (
          <div role="alert">
            Раздел недоступен · {error} <Button onClick={() => refresh((n) => n + 1)}>Повторить</Button>
          </div>
        ) : !d?.teams ? (
          <LoadingBlock />
        ) : (
          <>
            <details className="support-card" open={route.resource === 'profile'}>
              <summary>
                Почему недоступно? · {TEAM_ROLE_LABELS[d.role] ?? 'Нет команды'} · {d.plan.title}
              </summary>
              <p>
                {d.can_edit ? 'Роль разрешает редактирование.' : 'Роль не позволяет редактировать опросы.'}{' '}
                {!d.ai_enabled && 'ИИ отключён для пользователя.'}
              </p>
              {d.can_edit &&
                d.ai_enabled &&
                team?.token_plus_limit != null &&
                team.token_plus_used >= team.token_plus_limit && <p>Личный лимит Токенов+ исчерпан.</p>}
              {d.enforced &&
                d.balance.limit !== undefined &&
                (d.balance.used ?? 0) >= d.balance.limit &&
                !d.balance.extra && <p>Квота ИИ исчерпана, дополнительных токенов нет.</p>}
              {d.balance.limit !== undefined && (
                <p>
                  Использовано {d.balance.used} из {d.balance.limit} токенов. Куплено дополнительно{' '}
                  {d.balance.extra}.{' '}
                  {team?.token_plus_limit != null &&
                    'Личный лимит ' + team.token_plus_used + ' из ' + team.token_plus_limit}
                </p>
              )}
              {d.enforced && (
                <>
                  {Object.entries(d.plan.limits).map(([k, v]) => (
                    <div key={k}>
                      {LIMIT_LABELS[k as keyof typeof LIMIT_LABELS] ?? k} · {v}
                    </div>
                  ))}
                  <div>Функции тарифа · {d.plan.features.join(', ') || 'базовые'}</div>
                </>
              )}
              <p>
                Ответы и аналитика доступны в опросе. Изменения, оплата, отправка, генерация с ИИ и экспорт отключены.
              </p>
            </details>
            {d.projects && (
              <div className="support-row">
                <h2>Опросы</h2>
                <OptionsSelect
                  style={{ minWidth: 200 }}
                  aria-label="Проект"
                  value={route.project_id ?? ''}
                  options={[
                    { value: '', label: 'Все проекты' },
                    ...d.projects.map((p) => ({ value: p.id, label: p.name })),
                  ]}
                  onChange={(v) => navigate({ ...home, project_id: v || undefined })}
                />
              </div>
            )}
            {d.surveys?.length === 0 && <p>Опросов пока нет</p>}
            {d.surveys?.map((item) => (
              <div className="support-row support-card" key={item.id}>
                <strong>{item.name}</strong>
                <Tag>{SURVEY_STATUS_LABEL[item.status as keyof typeof SURVEY_STATUS_LABEL]}</Tag>
                {d.projects?.find((p) => p.id === item.project_id)?.name}
                <Button size="small" onClick={() => navigate({ ...home, resource: 'survey', survey_id: item.id })}>
                  Конструктор
                </Button>
                <Button
                  size="small"
                  onClick={() => navigate({ ...home, resource: 'results', survey_id: item.id })}
                >
                  Результаты
                </Button>
              </div>
            ))}
            {d.payments && (
              <>
                <h2>Покупки</h2>
                {!d.payments.length && 'Нет доступных покупок'}
                {d.payments.map((p, i) => (
                  <div className="support-card" key={i}>
                    {stamp(p.created_at)} · {product(p)} · {rub(p.amount_kopecks, p.currency)} ·{' '}
                    {paymentStates[p.status]} · Возврат {rub(p.refunded_kopecks, p.currency)}
                  </div>
                ))}
              </>
            )}
            {survey && (
              <>
                <h2>{survey.name}</h2>
                <div className="support-row">
                  {SURVEY_STATUS_LABEL[survey.status]} · {survey.anonymous ? 'Анонимный' : 'Неанонимный'} ·
                  Закрытие {stamp(survey.closes_at)}
                  <Button onClick={() => navigate({ ...route, resource: totals ? 'survey' : 'results' })}>
                    {totals ? 'Конструктор' : 'Результаты'}
                  </Button>
                </div>
                {totals ? (
                  <>
                    <Checkbox
                      disabled={!d.can_filter}
                      checked={totals.exclude_flagged}
                      onChange={(e) => navigate({ ...route, exclude_flagged: e.target.checked })}
                    >
                      Исключить некачественные ответы
                    </Checkbox>
                    <div className="support-card">
                      Ответов {totals.total} · В анализе {totals.used} · Исключено {totals.excluded} · Заполнено{' '}
                      {totals.completion_rate ?? 0}%
                    </div>
                    {totals.metrics?.map((m) => (
                      <div className="support-card" key={m.id}>
                        {m.name} · {m.value} {m.unit} · {m.n} ответов
                      </div>
                    ))}
                    {totals.questions.map((q, i) => (
                      <div key={i}>
                        {q.label} · Ответили {q.answered} из {q.shown} {q.mean != null && ' · Среднее ' + q.mean}
                        {q.options?.map((o) => (
                          <div className="support-row" key={o.label}>
                            <progress max={100} value={o.percent} />
                            {o.label} · {o.count} ({o.percent}%)
                          </div>
                        ))}
                      </div>
                    ))}
                  </>
                ) : (
                  <>
                    <SurveyFormTab
                      readOnly
                      survey={{
                        ...survey,
                        category_id: null,
                        category_name: null,
                        methodology_summary: null,
                        questions_count: survey.pages.reduce((n, p) => n + leafFields(p.fields).length, 0),
                        responses_count: 0,
                      }}
                      onEdit={() => {}}
                      onPreview={() => setPreview(!preview)}
                    />
                    {preview && <Preview survey={survey} />}
                    <LogicSummary survey={survey} />
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>}
      {end && (
        <Modal
          open
          title="Завершить просмотр"
          onCancel={() => showEnd(false)}
          onOk={finish}
          okText="Завершить"
          cancelText="Назад"
        >
          <div className="support-stack">
            <OptionsSelect
              placeholder="Результат проверки"
              value={result}
              options={options({
                reproduced: 'Воспроизведено',
                limited: 'Ограничение прав или тарифа',
                not_reproduced: 'Не воспроизведено',
              })}
              onChange={setResult}
            />
            {result === 'not_reproduced' && (
              <div>
                Уточните шаги, время, браузер и запросите снимок экрана. Просмотр не повторяет сеть и настройки
                устройства.
              </div>
            )}
            <Input.TextArea
              placeholder="Внутренняя заметка"
              value={note}
              maxLength={1000}
              onChange={(e) => setNote(e.target.value)}
            />
            {report}
          </div>
        </Modal>
      )}
    </div>
  );
}

export function SupportView({ children }: { children: ReactNode }) {
  const [session, set] = useState<ViewSession>();
  const [closed, close] = useState(false);
  const stop = useMemo(
    () => () => {
      bindSupportSession();
      set(undefined);
      close(true);
    },
    [],
  );
  useEffect(() => {
    let active = true;
    const listener = (e: MessageEvent) => {
      if (
        !window.opener ||
        e.origin !== location.origin ||
        e.source !== window.opener ||
        e.data?.kind !== 'support'
      )
        return;
      window.removeEventListener('message', listener);
      clearTimeout(timer);
      startView(e.data.id, e.data.reason)
        .then((s) => {
          if (!active) return;
          bindSupportSession(s.session);
          set(s);
        })
        .catch(stop);
    };
    const timer = setTimeout(stop, 4000);
    window.addEventListener('message', listener);
    window.opener?.postMessage('svod-ready', location.origin);
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener('message', listener);
    };
  }, [stop]);
  if (closed)
    return (
      <p className="support-body">Просмотр завершён или недоступен. Откройте новый сеанс из карточки клиента.</p>
    );
  return session ? <Viewer session={session} stop={stop}>{children}</Viewer> : <p className="support-body">Открываем просмотр…</p>;
}
