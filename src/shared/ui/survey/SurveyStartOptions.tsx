import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { PencilLine, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { recommendSurveyTemplates, type TemplateRecommendation } from '@/shared/api/surveyTemplates.api';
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
          { title: 'С помощью ИИ', description: 'Опишите задачу, и ИИ предложит вопросы.', icon: Sparkles, to: builder, ai: true },
          { title: 'Вручную', description: 'Добавьте вопросы в пустую анкету.', icon: PencilLine, to: manual, ai: false },
        ].map(({ title, description, icon: Icon, to, ai }) => (
          <Link key={title} to={to} state={ai ? draft : undefined}
            className={`flex min-w-0 items-start gap-3 rounded-xl border border-solid border-border bg-card p-3 transition-colors hover:bg-fill sm:p-4 ${ai ? 'survey-ai-glow' : ''}`}>
            {ai && <AiGlow />}
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <span className="flex flex-1 flex-col gap-1">
              <span className="text-sm font-semibold text-foreground">{title}</span>
              <span className="text-sm leading-5 text-muted-foreground">{description}</span>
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
            className="min-h-[var(--app-field-height)] w-full px-[var(--app-field-padding)] py-2 dark:[--app-field-focus-border:var(--app-border-strong)] [[data-design=classic]_&]:rounded-lg [[data-design=classic]_&]:bg-fill [[data-design=classic]_&]:px-3"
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
        <div className="flex flex-wrap items-center gap-2 max-[380px]:[&_button]:px-2 max-[380px]:[&_button]:text-xs">
          <Button type="submit" size="sm" variant="secondary" disabled={loading} aria-busy={loading}>
            {loading ? 'Подбираем…' : 'Подобрать шаблон'}
          </Button>
          <Button type="button" size="sm" variant="outline" aria-expanded={showGallery}
            onClick={() => {
              request.current?.abort();
              setLoading(false);
              setError('');
              setShowGallery(!showGallery);
            }}>
            {showGallery ? 'Скрыть шаблоны' : 'Все шаблоны'}
          </Button>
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
