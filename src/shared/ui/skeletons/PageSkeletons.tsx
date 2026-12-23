import { ContentBlock, ContentBlockHeader, ContentBlockBody } from '@/components/ui/content-block';
import type { CSSProperties, ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

import { IS_CLASSIC } from '../../config/design';
import { researchRoute, type ResearchView } from '../../utils/researchNavigation';
import { AccountSkeleton } from './AccountSkeleton';
import './skeletons.css';

type BoneProps = {
  w?: number | string;
  h?: number | string;
  r?: number | string;
  className?: string;
  style?: CSSProperties;
};

/** One grey placeholder bar */
export const Bone = ({ w = '100%', h = 14, r, className, style }: BoneProps) => (
  <span
    className={className ? `sk ${className}` : 'sk'}
    style={{ width: w, height: h, borderRadius: r, ...style }}
    aria-hidden="true"
  />
);

/** Root of every placeholder: screen readers hear «Загрузка…» once instead of a pile of empty shapes */
const Busy = ({ className, style, children }: { className?: string; style?: CSSProperties; children: ReactNode }) => (
  <div className={className} style={style} role="status" aria-busy="true" aria-live="polite">
    <span className="sk-sr-only">Загрузка…</span>
    {children}
  </div>
);

const range = (count: number) => Array.from({ length: count }, (_, index) => index);

export const ChartSkeleton = ({ height = 220 }: { height?: number }) => <Bone h={height} r={8} />;

/** Grid of project folders (the surveys home page) */
export const ProjectGridSkeleton = ({ count = 6 }: { count?: number }) => (
  <div className="project-grid" aria-hidden="true">
    {range(count).map((index) => (
      <div key={index} className="sk-folder">
        <Bone w="42%" h={18} className="sk-folder__tab" />
        <Bone className="sk-folder__body" />
      </div>
    ))}
  </div>
);

export const SurveysHomeSkeleton = () => (
  <Busy className="registry-page">
    <div className="registry-page__content">
      <Bone w={120} h={24} style={{ marginBottom: 'var(--space-16px)' }} />
      <ProjectGridSkeleton />
    </div>
  </Busy>
);

export const ProjectSurveysSkeleton = () => (
  <Busy className="registry-page">
    <div className="registry-page__header">
      <Bone w={148} h={32} r={8} style={{ marginBottom: 'var(--space-12px)' }} />
      <div className="registry-page__title-row">
        <Bone w={260} h={28} />
        <Bone w={148} h={32} r={8} />
      </div>
    </div>
    <div className="registry-page__content">
      <div className="project-page__toolbar">
        <Bone h={32} r={8} style={{ flex: '1 1 240px', maxWidth: 360 }} />
        <Bone w={170} h={32} r={8} />
        <Bone w={170} h={32} r={8} className="sk-hide-mobile" />
      </div>
      <div className="sk-stack" aria-hidden="true">
        {range(3).map((index) => <Bone key={index} h={48} r={16} />)}
      </div>
    </div>
  </Busy>
);

/** Rows of a registry table */
export const TableRowsSkeleton = ({ rows = 8 }: { rows?: number }) => (
  <div aria-hidden="true">
    {range(rows).map((index) => (
      <div key={index} className="sk-table__row">
        <Bone w={index % 3 === 0 ? '64%' : '82%'} />
        <Bone w="70%" />
        <Bone w="56%" />
        <Bone w={72} h={22} r={11} />
      </div>
    ))}
  </div>
);

export const PageTabsSkeleton = ({ widths = [46, 74, 60, 74, 76] }: { widths?: number[] }) => (
  <div className="sk-tabs h-[41px] w-full gap-6 overflow-hidden border-b border-border">
    {widths.map((width, index) => (
      <Bone key={index} w={width} className="shrink-0" />
    ))}
  </div>
);

export const RegistryPageSkeleton = ({ tabs = false, rows = 8 }: { tabs?: boolean; rows?: number }) => (
  <Busy className="registry-page">
    <div className="registry-page__header" style={tabs ? undefined : { paddingBottom: 0 }}>
      <div className="registry-page__title-row">
        <Bone w={220} h={28} />
        <Bone w={140} h={32} r={8} />
      </div>
      {tabs && <PageTabsSkeleton widths={[96, 120, 88]} />}
    </div>
    <div className="registry-page__content">
      <div className="sk-panel">
        <div className="sk-row" style={{ marginBottom: 'var(--space-12px)' }}>
          <Bone w={280} h={32} r={8} />
          <Bone w={140} h={32} r={8} className="sk-hide-mobile" />
        </div>
        <TableRowsSkeleton rows={rows} />
      </div>
    </div>
  </Busy>
);

/** Body of the survey overview tab: the figure cards and the chart */
export const SurveyOverviewSkeleton = () => (
  <div aria-hidden="true">
    <div className="sk-stats">
      {range(4).map((index) => (
        <div key={index} className="sk-panel sk-stack">
          <Bone w="58%" h={12} />
          <Bone w="36%" h={28} />
        </div>
      ))}
    </div>
    <div className="sk-panel sk-stack" style={{ gap: 'var(--space-16px)' }}>
      <Bone w={200} h={18} />
      <ChartSkeleton />
    </div>
  </div>
);

/** The body of one survey tab, drawn under tabs that have already switched while the panel mounts */
export const SurveyTabSkeleton = ({ view }: { view: 'overview' | 'form' | 'publication' | 'responses' | 'analytics' }) => (
  <Busy>
    {view === 'form' ? (
      <div className="sk-stack" style={{ gap: 'var(--space-8px)' }}>
        {range(8).map((index) => (
          <Bone key={index} h={46} r={12} />
        ))}
      </div>
    ) : view === 'publication' ? (
      <div className="sk-stack" style={{ gap: 'var(--space-16px)' }}>
        {range(3).map((index) => (
          <div key={index} className="sk-panel sk-stack" style={{ gap: 14 }}>
            <Bone w="40%" h={18} />
            <Bone w={index % 2 ? '64%' : '88%'} />
            <Bone w={160} h={32} r={8} />
          </div>
        ))}
      </div>
    ) : view === 'responses' ? (
      <div className="sk-panel">
        <TableRowsSkeleton />
      </div>
    ) : (
      <SurveyOverviewSkeleton />
    )}
  </Busy>
);

/** The classic design keeps its own survey page header */
const SurveyViewSkeletonClassic = () => (
  <Busy className="survey-page">
    <header className="survey-page__header">
      <div className="survey-page__container">
        <div className="sk-row sk-row--wrap">
          <Bone w={32} h={32} r={8} />
          <Bone w={300} h={28} />
          <Bone w={72} h={22} r={6} />
          <div className="sk-row__end sk-hide-mobile">
            <Bone w={124} h={32} r={8} />
            <Bone w={124} h={32} r={8} />
            <Bone w={32} h={32} r={8} />
          </div>
        </div>
      </div>
      <div className="survey-page__container">
        <div className="sk-tabs">
          {[56, 72, 88, 80].map((w) => (
            <Bone key={w} w={w} h={16} />
          ))}
        </div>
      </div>
    </header>
    <div className="survey-page__body">
      <div className="survey-page__container">
        <SurveyOverviewSkeleton />
      </div>
    </div>
  </Busy>
);

/**
 * The survey page before anything about the survey is known (a page opened by its address).
 * The new design draws the real header with its classes, so the back button, the title, the actions and the
 * tabs stand where the page will put them; the body is the skeleton of the tab in the address.
 */
export const SurveyViewSkeleton = ({ view = 'overview' }: { view?: ResearchView }) =>
  IS_CLASSIC ? (
    <SurveyViewSkeletonClassic />
  ) : (
    <Busy className="survey-page survey-page--agent-layout research-workspace">
      <ContentBlock className="survey-page__main">
        <ContentBlockHeader className="survey-page__header px-0 pb-0">
          <div className="research-workspace__heading research-workspace__heading--toolbar survey-page__container">
            <Bone w={128} h={36} r={8} />
            <div className="research-workspace__title">
              <Bone w={420} h={36} r={8} style={{ maxWidth: '100%' }} />
              <Bone w={58} h={20} r={6} style={{ flex: 'none', marginTop: 'var(--space-8px)' }} />
            </div>
            <div className="survey-page__actions">
              <Bone w={36} h={36} r={8} />
              <Bone w={36} h={36} r={8} />
              {/* «Спросить ИИ» and «Редактировать» */}
              <Bone w={138} h={36} r={8} className="max-md:size-9" />
              <Bone w={150} h={36} r={8} className="max-md:size-9" />
            </div>
          </div>
          <div className="survey-page__container">
            <div className="survey-page__tabs-row">
              <PageTabsSkeleton />
            </div>
          </div>
        </ContentBlockHeader>
        <ContentBlockBody className="survey-page__body px-0">
          <div className="survey-page__container">
            <SurveyTabSkeleton view={view} />
          </div>
        </ContentBlockBody>
      </ContentBlock>
    </Busy>
  );

export const FormEditorSkeleton = () => (
  <Busy className="sk-editor">
    <div className="sk-editor__header">
      <Bone w={32} h={32} r={8} />
      <Bone w={220} h={24} />
      <div className="sk-row__end">
        <Bone w={140} h={32} r={8} className="sk-hide-mobile" />
        <Bone w={32} h={32} r={8} />
        <Bone w={110} h={32} r={8} />
      </div>
    </div>
    <FormEditorBodySkeleton />
  </Busy>
);

export const FormEditorBodySkeleton = () => (
  <div className={IS_CLASSIC ? 'sk-editor__body' : 'sk-editor__body form-editor__body'}>
    <aside className="sk-editor__tools" aria-hidden="true">
      <Bone w={120} h={16} style={{ marginBottom: 'var(--space-8px)' }} />
      {range(9).map((index) => (
        <Bone key={index} h={36} r={8} />
      ))}
    </aside>
    <div className="sk-editor__canvas">
      <div className="sk-editor__sheet">
        <div className="sk-panel sk-stack">
          <Bone w="52%" h={28} />
          <Bone w="76%" />
        </div>
        {range(3).map((index) => (
          <div key={index} className="sk-panel sk-stack">
            <Bone w={index === 1 ? '34%' : '46%'} />
            <Bone h={36} r={8} />
          </div>
        ))}
      </div>
    </div>
  </div>
);

/** A record page (request, form): a header and two columns of cards */
export const DetailPageSkeleton = () => (
  <Busy className="registry-page">
    <div className="registry-page__header" style={{ paddingBottom: 0 }}>
      <div className="registry-page__title-row">
        <div className="sk-row">
          <Bone w={32} h={32} r={8} />
          <Bone w={280} h={28} />
        </div>
        <Bone w={140} h={32} r={8} />
      </div>
    </div>
    <div className="registry-page__content">
      <DetailBodySkeleton />
    </div>
  </Busy>
);

/** Body of a record page under a header that is already drawn */
export const DetailBodySkeleton = () => (
  <Busy className="sk-detail" style={{ padding: 'var(--space-24px)' }}>
    <div className="sk-panel sk-stack" style={{ gap: 14 }}>
      <Bone w="40%" h={18} />
      {range(6).map((index) => (
        <Bone key={index} w={index % 2 ? '88%' : '100%'} />
      ))}
    </div>
    <div className="sk-panel sk-stack" style={{ gap: 14 }}>
      <Bone w="50%" h={18} />
      {range(4).map((index) => (
        <Bone key={index} w={index % 2 ? '64%' : '80%'} />
      ))}
    </div>
  </Busy>
);

/** A form being filled in, under a header that is already drawn */
export const FormBodySkeleton = () => (
  <Busy className="sk-editor__canvas">
    <div className="sk-editor__sheet">
      <div className="sk-panel sk-stack">
        <Bone w="52%" h={28} />
        <Bone w="76%" />
      </div>
      {range(4).map((index) => (
        <div key={index} className="sk-panel sk-stack">
          <Bone w={index % 2 ? '34%' : '46%'} />
          <Bone h={36} r={8} />
        </div>
      ))}
    </div>
  </Busy>
);

// Own classes: ProfilePage.css comes with the page chunk, which is exactly what is still loading
export const ProfileSkeleton = ({ tab }: { tab?: string | null }) => (
  <div className="sk-profile">
    <div className="sk-profile__layout">
      <Bone w={160} h={36} />
      <div className="sk-profile__tabs" aria-hidden="true">
        {[56, 90, 22, 82, 68].map((width) => (
          <Bone key={width} w={width} h={12} />
        ))}
      </div>
      {tab === 'subscription' ? <AccountSkeleton section="subscription" /> : (
        <div className="sk-panel">
          <AccountSkeleton section={tab === 'security' || tab === 'ai' || tab === 'integrations' ? tab : 'profile'} />
        </div>
      )}
    </div>
  </div>
);

const SettingsSkeleton = ({ tab }: { tab: string | null }) => (
  <div className="registry-page">
    <div className="registry-page__header">
      <div className="registry-page__title-row"><Bone w={112} h={22} /></div>
      <PageTabsSkeleton widths={[60, 54, 84]} />
    </div>
    <div className="registry-page__content settings-page__content">
      <AccountSkeleton section={tab === 'integrations' || tab === 'plans' ? tab : 'team'} />
    </div>
  </div>
);

/** Respondent's questionnaire: a title and a few questions */
export const PublicFormSkeleton = ({ embedded = false }: { embedded?: boolean }) => (
  <Busy className={embedded ? 'sk-public sk-public--embedded' : 'sk-public'}>
    <div className="sk-public__card">
      <div className="sk-stack" style={{ gap: 'var(--space-12px)' }}>
        <Bone w="64%" h={30} />
        <Bone w="88%" />
      </div>
      {range(4).map((index) => (
        <div key={index} className="sk-panel sk-stack" style={{ gap: 'var(--space-12px)' }}>
          <Bone w={index % 2 ? '42%' : '58%'} h={16} />
          <Bone h={36} r={8} />
        </div>
      ))}
      <Bone w={140} h={40} r={8} style={{ alignSelf: 'flex-end' }} />
    </div>
  </Busy>
);

/** Placeholder that matches the page about to open, by its address */
export const RouteSkeleton = () => {
  const { pathname, search } = useLocation();
  const path = pathname.replace(/\/+$/, '') || '/';

  if (path === '/surveys') return <SurveysHomeSkeleton />;
  if (path.startsWith('/surveys/projects/')) return <ProjectSurveysSkeleton />;
  if (/^\/(surveys|forms)\/(create|[^/]+\/edit)$/.test(path)) return <FormEditorSkeleton />;
  if (path.startsWith('/surveys/')) return <SurveyViewSkeleton view={researchRoute(path).view} />;
  if (/^\/(requests|forms)\/[^/]+$/.test(path)) return <DetailPageSkeleton />;
  if (path === '/profile') return <ProfileSkeleton tab={new URLSearchParams(search).get('tab')} />;
  if (path === '/settings') return <SettingsSkeleton tab={new URLSearchParams(search).get('tab')} />;
  if (path === '/admin' || path === '/participants') return <RegistryPageSkeleton tabs />;
  return <RegistryPageSkeleton />;
};

/** The whole shell (header, sidebar and the page) while the session is checked */
export const AppShellSkeleton = () => (
  <div className="app-shell-grid">
    <aside className="sk-sidebar" aria-hidden="true">
      <Bone w={120} h={28} style={{ marginBottom: 'var(--space-16px)' }} />
      {range(3).map((index) => (
        <Bone key={index} h={32} r={8} />
      ))}
    </aside>
    <div className="app-shell-main">
      <div className="app-content-header sk-header" aria-hidden="true">
        <Bone w={140} h={24} />
        <Bone w={32} h={32} r="50%" />
      </div>
      <main className="app-shell-content">
        <RouteSkeleton />
      </main>
    </div>
  </div>
);
