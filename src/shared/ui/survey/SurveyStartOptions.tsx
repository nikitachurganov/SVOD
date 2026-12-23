import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { recommendSurveyTemplates, type TemplateRecommendation } from '@/shared/api/surveyTemplates.api';
import { IS_CLASSIC } from '@/shared/config/design';
import { useOrganization } from '@/shared/hooks/organization.hooks';
import { AiGlow } from '@/shared/ui/AiGlow';
import { AutoGrowInput } from '@/shared/ui/form-builder/AutoGrowInput';
import { TemplateGallery } from './TemplateGallery';

type StartProps = { projectId?: string; defaultShowGallery?: boolean };

export function SurveyStartOptions(props: StartProps) {
  const { canEdit, activeOrganization } = useOrganization();
  if (!canEdit || !activeOrganization) {
    return (
      <section className="space-y-4" aria-labelledby="survey-templates">
        <h1 id="survey-templates" className="text-lg font-bold text-foreground">Шаблоны опросов</h1>
        <TemplateGallery projectId={props.projectId} />
      </section>
    );
  }
  return <TemplateFinder key={activeOrganization.id} organizationId={activeOrganization.id} {...props} />;
}

function TemplateFinder({ organizationId, projectId, defaultShowGallery = false }: StartProps & { organizationId: string }) {
  const [brief, setBrief] = useState('');
  const [matches, setMatches] = useState<TemplateRecommendation[]>();
  const [showGallery, setShowGallery] = useState(defaultShowGallery);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const errorId = useId();
  const missingBrief = Boolean(error) && !brief.trim();
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const query = new URLSearchParams();
  if (projectId) query.set('project', projectId);
  const builder = { pathname: '/surveys/create', search: query.toString() };
  query.set('mode', 'manual');
  const manual = { pathname: '/surveys/create', search: query.toString() };
  const draft = brief.trim() ? { surveyBrief: brief.trim() } : undefined;
  const noMatch = matches?.length === 0;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (loading) return;
    if (!brief.trim()) {
      setError('Укажите тему или цель опроса.');
      event.currentTarget.querySelector('textarea')?.focus();
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setShowGallery(false);
    setMatches(undefined);
    setError('');
    try {
      const result = await recommendSurveyTemplates(organizationId, brief.trim(), controller.signal);
      if (!controller.signal.aborted) setMatches(result);
    } catch (e) {
      if (controller.signal.aborted) return;
      const response = isAxiosError(e) ? e.response : undefined;
      if (response?.status === 429) setError('Слишком много запросов. Попробуйте чуть позже.');
      else if (response?.data?.detail?.code === 'ai_disabled') setError('ИИ отключён для вашего аккаунта. Выберите шаблон вручную.');
      else if (response?.status === 403) setError('Для подбора нужны подтверждённая почта и права редактора.');
      else setError('ИИ не смог подобрать шаблон. Повторите попытку или откройте все шаблоны.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          { title: 'С помощью ИИ', description: 'Опишите задачу, и ИИ предложит вопросы.', to: builder, ai: true },
          { title: 'Вручную', description: 'Добавьте вопросы в пустую анкету.', to: manual, ai: false },
        ].map(({ title, description, to, ai }) => (
          <Link key={title} to={to} state={ai ? draft : undefined}
            className={`flex min-w-0 items-center gap-3 rounded-xl border border-solid border-border bg-card p-3 transition-colors hover:bg-card-hover active:bg-card-pressed sm:p-4 ${ai ? 'survey-ai-glow' : ''}`}>
            {ai && <AiGlow />}
            <StartIllustration ai={ai} />
            <span className="flex flex-1 flex-col gap-1 sm:self-start">
              <span className="text-sm font-semibold text-foreground">{title}</span>
              <span className="text-sm leading-5 text-balance text-muted-foreground">{description}</span>
            </span>
          </Link>
        ))}
      </div>

      <form className="space-y-3" onSubmit={submit}>
        <h2 className="text-base font-bold text-foreground">Подберем готовый шаблон</h2>
        <label className="block">
          <span className="sr-only">Тема, цель и аудитория опроса</span>
          <AutoGrowInput
            multiline
            fixedRows={4}
            background="white"
            maxLength={2000}
            className="w-full dark:[--app-field-focus-border:var(--app-border-strong)] [[data-design=classic]_&]:rounded-lg [[data-design=classic]_&]:bg-fill [[data-design=classic]_&]:px-3"
            placeholder="Кого хотите опросить и что узнать?"
            aria-invalid={missingBrief}
            aria-describedby={missingBrief ? errorId : undefined}
            value={brief}
            onChange={value => {
              request.current?.abort();
              setLoading(false);
              setMatches(undefined);
              setError('');
              setBrief(value);
            }}
          />
        </label>
        {error && <p id={errorId} role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap items-center gap-2 max-[380px]:*:px-2 max-[380px]:*:text-xs">
          <Button type="submit" size="sm" variant="secondary" disabled={loading} aria-busy={loading}>
            {loading ? 'Подбираем…' : 'Подобрать шаблон'}
          </Button>
          {defaultShowGallery || IS_CLASSIC ? (
            <Button type="button" size="sm" variant="outline" aria-expanded={showGallery}
              onClick={() => {
                request.current?.abort();
                setLoading(false);
                setError('');
                setShowGallery(!showGallery);
              }}>
              {showGallery ? 'Скрыть шаблоны' : 'Все шаблоны'}
            </Button>
          ) : (
            <Button size="sm" variant="ghost" asChild>
              <Link to={{ pathname: '/surveys/templates', search: builder.search }}>Все шаблоны</Link>
            </Button>
          )}
        </div>
      </form>

      {matches && !showGallery && (
        <section className="space-y-3" aria-live="polite">
          {noMatch ? (
            <div className="space-y-2 rounded-xl bg-fill p-4">
              <h3 className="text-sm font-semibold">Подходящего шаблона нет</h3>
              <p className="text-sm leading-5 text-muted-foreground">
                Перенесём описание в конструктор. Токены спишутся только после отправки запроса на генерацию.
              </p>
              <Button size="sm" asChild>
                <Link to={builder} state={draft}><Sparkles aria-hidden="true" />Собрать с помощью ИИ</Link>
              </Button>
            </div>
          ) : (
            <>
              <h3 className="text-sm font-semibold">Подходящие шаблоны</h3>
              <TemplateGallery projectId={projectId} recommendations={matches} />
            </>
          )}
        </section>
      )}

      {showGallery && (
        <section className="space-y-4" aria-labelledby="survey-templates">
          <h2 id="survey-templates" className="text-lg font-bold text-foreground">Шаблоны опросов</h2>
          <TemplateGallery projectId={projectId} />
        </section>
      )}
    </div>
  );
}

function StartIllustration({ ai }: { ai: boolean }) {
  const id = useId();
  const amber = `url(#${id}-amber)`;

  return (
    <svg aria-hidden="true" viewBox="0 0 76 64" className="w-16 shrink-0 overflow-visible sm:w-[76px]">
      <defs>
        <linearGradient id={`${id}-amber`} x1=".2" y1="0" x2=".65" y2="1">
          <stop stopColor="#ffd487" />
          <stop offset=".5" stopColor="#ffab39" />
          <stop offset="1" stopColor="#ff791a" />
        </linearGradient>
        <linearGradient id={`${id}-glass`} x2=".5" y2="1">
          <stop stopColor="#fff" stopOpacity=".46" />
          <stop offset=".55" stopColor="#fff0c9" stopOpacity=".16" />
          <stop offset="1" stopColor="#ffe4b9" stopOpacity=".45" />
        </linearGradient>
        <filter id={`${id}-blur`} x="-50%" y="-50%" width="200%" height="200%" colorInterpolationFilters="sRGB">
          <feGaussianBlur stdDeviation="4.5" />
        </filter>
        {ai ? (
          <>
            <path id={`${id}-back`} d="M7 20Q7 6 21 6H40Q54 6 54 20V29Q54 43 40 43H25L16 50Q13 52 13 48V41Q7 38 7 29Z" />
            <path id={`${id}-front`} d="M21 32Q21 18 35 18H55Q69 18 69 32V39Q69 48 62 51V58Q62 62 59 60L50 53H35Q21 53 21 39Z" />
          </>
        ) : (
          <>
            <rect id={`${id}-back`} x="19" y="5" width="36" height="44" rx="11" />
            <rect id={`${id}-front`} x="10" y="15" width="40" height="44" rx="11" />
          </>
        )}
        <mask id={`${id}-outside`}>
          <rect width="76" height="64" fill="white" />
          <use href={`#${id}-front`} fill="black" />
        </mask>
        <clipPath id={`${id}-inside`}><use href={`#${id}-front`} /></clipPath>
      </defs>

      <use href={`#${id}-back`} fill={amber} mask={`url(#${id}-outside)`} />
      <g className="drop-shadow-[0_3px_4px_#ad3c0033]">
        <g clipPath={`url(#${id}-inside)`}>
          <use href={`#${id}-back`} fill={amber} filter={`url(#${id}-blur)`} />
        </g>
        <use href={`#${id}-front`} fill={`url(#${id}-glass)`} stroke="white" strokeOpacity=".52" />
      </g>
      <g className="drop-shadow-[0_2px_2px_#ad3c004d]">
        {ai ? (
          <path fill="white" d="M40 24C42 32 44 34 52 36C44 38 42 40 40 48C38 40 36 38 28 36C36 34 38 32 40 24ZM54 21Q55 26 60 27Q55 28 54 33Q53 28 48 27Q53 26 54 21Z" />
        ) : (
          <>
            <path d="M19 27H40M19 36H35M19 45H29" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" />
            <g transform="translate(68 20) rotate(36) scale(1.1)">
              <path fill={amber} d="M-5 5a5 5 0 0 1 10 0v31l-4 7q-1 2-2 0l-4-7Z" />
              <path fill="#fff0c9" d="M-5 7H5V10H-5ZM-5 36H5L2 41H-2Z" />
            </g>
          </>
        )}
      </g>
    </svg>
  );
}
