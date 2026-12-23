import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BookOpen, Copy, Heart, Images, MousePointer2, Plus, ScanText, Timer } from 'lucide-react';
import { useResearchUnsavedChanges } from '@/shared/hooks/useResearchUnsavedChanges';
import { Checkbox } from '@/components/ui/fields/choices';
import { AppModal } from '@/shared/ui/AppModal';
import { Button } from '@/components/ui/button';
import { useOrganization } from '@/shared/hooks/organization.hooks';
import { SURVEYS_CHANGED_EVENT } from '@/shared/api/surveys.api';
import api from '@/shared/lib/api';
import { devices, issues, message, names, template, templates, type Study } from './model';
import { Preview } from './Player';
import { ScreenBuilder } from './Builder';
import { Results } from './Results';
import { ContentBlock, ContentBlockHeader, ContentBlockBody } from '@/components/ui/content-block';
import { SurveyBuilderHeader } from '@/shared/ui/form-builder/SurveyBuilderHeader';
import { SurveyStatusTag } from '@/shared/ui/survey/ResearchNavigation';
import { AppTabs } from '@/shared/ui/AppTabs';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import './screens.css';

const icons = [Plus, Timer, MousePointer2, ScanText, Heart, Images, BookOpen];
export function TemplateGrid({ select, busy }: { select: (key: string) => void; busy: boolean }) {
  return (
    <section className="sc-templates">
      {templates.map(([key, title, desc], i) => {
        const Icon = icons[i];
        return (
          <button
            type="button"
            className="sc-card sc-stack"
            key={key}
            disabled={busy}
            onClick={() => select(key)}
          >
            <span className="sc-template-heading">
              <span className="sc-symbol">
                <Icon size={16} aria-hidden="true" />
              </span>
              <strong>{title}</strong>
            </span>
            <p>{desc}</p>
          </button>
        );
      })}
    </section>
  );
}
const notify = () => window.dispatchEvent(new Event(SURVEYS_CHANGED_EVENT));
export function NewScreenStudy() {
  const [params] = useSearchParams();
  const { activeOrganization } = useOrganization();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const started = useRef(false);
  const keys = useRef(new Map<string, string>());
  const org = activeOrganization?.id;
  const preset = params.get('template');
  const project = params.get('project');
  const create = useCallback(
    async (type: string) => {
      if (!org || started.current) return;
      started.current = true;
      setError('');
      setBusy(true);
      const scope = [org, project, type].join('/');
      const key = keys.current.get(scope) ?? crypto.randomUUID();
      keys.current.set(scope, key);
      try {
        const { data } = await api.post(
          '/screens',
          { organization_id: org, project_id: project, draft: template(type) },
          { headers: { 'Idempotency-Key': key } },
        );
        notify();
        navigate('/surveys/screens/' + data.id + '/edit', { replace: true });
      } catch (e) {
        setError(message(e));
        started.current = false;
        setBusy(false);
      }
    },
    [org, project, navigate],
  );
  useEffect(() => {
    if (!org || !['five', 'click', 'blank'].includes(preset ?? '')) return;
    const timer = setTimeout(() => void create(preset!), 0);
    return () => clearTimeout(timer);
  }, [org, preset, create]);
  return (
    <div className="app-dashboard-page sv-ui sc">
      <div className="sc-wrap sc-stack">
        <h1>Экраны</h1>
        <p>Выберите готовый сценарий или соберите свой. Все шаги можно изменить перед публикацией.</p>
        {error && (
          <div role="alert" className="sc-error">
            {error}
          </div>
        )}
        {busy ? <p role="status">Создаём черновик…</p> : <TemplateGrid select={create} busy={!org} />}
      </div>
    </div>
  );
}

const tabs = {
  edit: 'Шаги',
  publication: 'Публикация',
  results: 'Результаты',
};
export function StudyPage() {
  const { id, tab: routeTab = 'edit' } = useParams();
  const tab = routeTab === 'preview' ? 'edit' : routeTab;
  const { activeOrganization, canEdit } = useOrganization();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [study, set] = useState<Study>();
  const [dirty, mark] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, say] = useState('');
  const [error, fail] = useState('');
  const [tick, refresh] = useState(0);
  const base = '/screens/' + id;
  const org = activeOrganization?.id;
  const back = state?.researchList;
  const to = back?.pathname ? back.pathname + back.search : '/surveys/studies';
  useEffect(() => {
    const controller = new AbortController();
    api
      .get<Study>(base, { signal: controller.signal })
      .then((r) => {
        if (!controller.signal.aborted) {
          if (org && r.data.organization !== org) {
            fail('Переключитесь на команду этого теста.');
            return;
          }
          set(r.data);
          mark(false);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) fail(message(e));
      });
    return () => controller.abort();
  }, [base, org, tick]);
  const saving = useRef(false);
  useResearchUnsavedChanges(dirty, saving, '/surveys/screens/' + id + '/');
  if (!study || study.id !== id || study.organization !== org)
    return (
      <div className="sc sc-card">
        {error || 'Загружаем исследование…'}
        {error && (
          <Button
            onClick={() => {
              fail('');
              refresh((i) => i + 1);
            }}
          >
            Повторить
          </Button>
        )}
      </div>
    );
  const problems = issues(study.draft);
  const link = location.origin + '/screens/' + study.token;
  const go = (key: string) => {
    say('');
    navigate('/surveys/screens/' + id + '/' + key, { state });
  };
  const action = async (type: 'save' | 'publish' | 'stop') => {
    if (busy || !canEdit) return;
    if (
      type === 'stop' &&
      !window.confirm(
        'Остановить сбор? Новые участники не смогут начать тест. У остальных будет ещё 30 минут.',
      )
    )
      return;
    setBusy(true);
    fail('');
    say('');
    try {
      let revision = study.revision;
      if (dirty && type !== 'stop') {
        const { data } = await api.put(base + '/draft', { revision, draft: study.draft });
        revision = data.revision;
        set({ ...study, revision });
        mark(false);
        notify();
      }
      if (type === 'save') {
        say('Черновик сохранён');
        return;
      }
      const { data } = await api.post(base + '/' + type, { revision });
      if (type === 'stop' && dirty) {
        set({
          ...study,
          revision: study.revision + 1,
          status: 'closed',
          stoppedAt: new Date(Date.parse(data.deadline) - 1800000).toISOString(),
        });
        say('Сбор остановлен. Изменения в черновике не сохранены.');
        notify();
        return;
      }
      say(type === 'publish' ? 'Опубликована версия ' + data.version : 'Сбор остановлен');
      refresh((i) => i + 1);
      notify();
    } catch (e) {
      fail(message(e));
    } finally {
      setBusy(false);
    }
  };
  const change = (next: Study) => {
    set(next);
    mark(true);
    say('');
  };
  return (
    <ScreenWorkspace
      study={study}
      tab={tab}
      onClosePreview={
        routeTab === 'preview'
          ? () => navigate('/surveys/screens/' + id + '/edit', { state, replace: true })
          : undefined
      }
      go={go}
      back={() => navigate(to)}
      busy={busy}
      dirty={dirty}
      canEdit={canEdit}
      save={() => void action('save')}
      onChange={change}
    >
      {(error || notice) && (
        <div className="sc px-6">
          {error && (
            <div className="sc-error" role="alert">
              {error}
            </div>
          )}
          {notice && <p role="status">{notice}</p>}
        </div>
      )}
      {tab === 'edit' && (
        <ScreenBuilder
          readOnly={!canEdit}
          study={study}
          busy={busy || !canEdit}
          upload={setBusy}
          onChange={change}
        />
      )}
      {tab === 'publication' && (
        <section className="sc-card sc-stack">
          <h2>
            {study.status === 'open'
              ? 'Сбор открыт'
              : study.status === 'closed'
                ? 'Сбор остановлен'
                : 'Подготовка к публикации'}
          </h2>
          {study.versions.length > 0 && (
            <>
              <p>
                Версия {study.versions[0].number} ·{' '}
                {new Date(study.versions[0].published_at).toLocaleString('ru')}
              </p>
              <div className="sc-line">
                <input
                  readOnly
                  aria-label="Ссылка на исследование"
                  onFocus={(e) => e.target.select()}
                  value={link}
                />
                <Button
                  variant="outline"
                  onClick={() =>
                    navigator.clipboard
                      .writeText(link)
                      .then(() => say('Ссылка скопирована'))
                      .catch(() => fail('Скопируйте ссылку из поля.'))
                  }
                >
                  <Copy />
                  Скопировать
                </Button>
              </div>
            </>
          )}
          {study.stoppedAt && (
            <p>
              Для начатых прохождений приём до{' '}
              {new Date(Date.parse(study.stoppedAt) + 1800000).toLocaleString('ru')}.
            </p>
          )}
          <DeviceSettings
            draft={study.draft}
            disabled={busy || !canEdit}
            onChange={(draft) => change({ ...study, draft })}
          />
          {problems.length > 0 && (
            <div className="sc-error" role="alert">
              {problems.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
              <Button variant="outline" onClick={() => go('edit')}>
                В конструктор
              </Button>
            </div>
          )}
          {canEdit && (
            <div className="sc-line">
              <Button disabled={busy || !!problems.length} onClick={() => void action('publish')}>
                {study.versions.length ? 'Опубликовать версию' : 'Опубликовать'}
              </Button>
              {study.status === 'open' && (
                <Button disabled={busy} variant="outline" onClick={() => void action('stop')}>
                  Остановить сбор
                </Button>
              )}
            </div>
          )}
          <small>Публикация сохраняет ссылку. Начавшие тест участники закончат его на своей версии.</small>
        </section>
      )}
      {tab === 'results' && <Results study={study} canEdit={canEdit} />}
    </ScreenWorkspace>
  );
}

export function DeviceSettings({
  draft: d,
  disabled,
  onChange,
}: {
  draft: Study['draft'];
  disabled: boolean;
  onChange: (draft: Study['draft']) => void;
}) {
  const set = (patch: Partial<Study['draft']>) => onChange({ ...d, ...patch });
  return (
    <section className="sc-stack" aria-label="Устройства">
      <h3>Устройства</h3>
      {devices.map((device) => (
        <Checkbox
          key={device}
          disabled={disabled}
          checked={d.devices.includes(device)}
          onChange={(e) =>
            set({
              devices: e.target.checked ? [...d.devices, device] : d.devices.filter((x) => x !== device),
            })
          }
        >
          {names[device]}
        </Checkbox>
      ))}
      <Checkbox disabled={disabled} checked={d.scale} onChange={(e) => set({ scale: e.target.checked })}>
        Масштабировать версию для другого устройства, если нужной нет
      </Checkbox>
    </section>
  );
}

function PreviewContent({ study }: { study: Study }) {
  const [device, setDevice] = useState(study.draft.devices[0] ?? 'desktop');
  return (
    <div className="sv-ui sc">
      <div className="sc-stack">
        <div className="sc-line">
          <p>Действия и ответы не сохраняются</p>
          <div className="sc-options">
            {devices.map((d) => (
              <button key={d} aria-pressed={d === device} onClick={() => setDevice(d)}>
                {names[d]}
              </button>
            ))}
          </div>
        </div>
        <div className={'sc-preview ' + device}>
          <Preview key={device} study={study} device={device} />
        </div>
      </div>
    </div>
  );
}

export function ScreenWorkspace({
  study,
  tab,
  onClosePreview,
  go,
  back,
  busy,
  dirty,
  canEdit,
  save,
  onChange,
  children,
}: {
  study: Study;
  tab: string;
  onClosePreview?: () => void;
  go: (tab: string) => void;
  back: () => void;
  busy: boolean;
  dirty: boolean;
  canEdit: boolean;
  save: () => void;
  onChange: (study: Study) => void;
  children: React.ReactNode;
}) {
  const compact = useMediaQuery('(max-width: 767px)');
  const [previewOpen, setPreviewOpen] = useState(false);
  const common = {
    onPreview: () => setPreviewOpen(true),
    compact,
    backLabel: 'К тестам',
    onBack: back,
    title: study.draft.name,
    badge: <SurveyStatusTag survey={{ status: study.status }} className="survey-page__status" />,
  };
  return (
    <div className="sv-ui survey-page research-workspace form-editor-layout">
      <ContentBlock className="app-form-editor flex-1">
        <ContentBlockHeader className="survey-page__header px-0 pb-0">
          {canEdit ? (
            <SurveyBuilderHeader
              {...common}
              mode={study.status === 'draft' ? 'create' : 'edit'}
              titleLabel="Название теста"
              placeholder="Название теста"
              titleMaxLength={500}
              titleReadOnly={busy}
              onTitleChange={(name) => onChange({ ...study, draft: { ...study.draft, name } })}
              saveStatus={
                study.status === 'draft' || compact || busy ? undefined : dirty ? 'Не сохранено' : 'Сохранено'
              }
              saveDisabled={busy}
              onSave={save}
            />
          ) : (
            <SurveyBuilderHeader {...common} mode="read" title={study.draft.name || 'Новое исследование'} />
          )}
          <div className="survey-page__container">
            <div className="survey-page__tabs-row">
              <div className="research-editor-navigation min-w-0 flex-1">
                <AppTabs
                  activationMode="manual"
                  variant="line"
                  className="w-full"
                  activeKey={tab}
                  onChange={go}
                  items={Object.entries(tabs).map(([key, label]) => ({ key, label, disabled: busy }))}
                />
              </div>
            </div>
          </div>
        </ContentBlockHeader>
        {tab === 'edit' ? (
          children
        ) : (
          <ContentBlockBody key={tab} className="sc">
            <div className="sc-wrap sc-stack">{children}</div>
          </ContentBlockBody>
        )}
      </ContentBlock>
      <AppModal
        open={previewOpen || !!onClosePreview}
        onCancel={onClosePreview ?? (() => setPreviewOpen(false))}
        title="Предпросмотр"
        footer={null}
        width={800}
        styles={{ body: { padding: 0 } }}
      >
        <PreviewContent study={study} />
      </AppModal>
    </div>
  );
}
