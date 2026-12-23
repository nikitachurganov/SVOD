import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createSurveyFromTemplate, getSurveyTemplate, getSurveyTemplates, type SurveyTemplate, type SurveyTemplateDetail, type TemplateRecommendation } from '../../api/surveyTemplates.api';
import { ChevronRight } from 'lucide-react';
import type { CreateFormFieldPayload } from '../../api/forms.api';
import { useOrganization } from '../../hooks/organization.hooks';
import { useNotifications } from '../../context/notifications.context';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';

type MockTone = 'orange' | 'emerald' | 'amber' | 'purple';
const TONES: MockTone[] = ['orange', 'emerald', 'amber', 'purple'];
const TONE_BY_TEMPLATE: Record<string, MockTone> = { usability: 'orange', insights: 'emerald', cta: 'amber', nps: 'purple', csat: 'emerald', ces: 'amber', sus: 'orange', ueq: 'purple', needs: 'orange', purchase: 'emerald', brand: 'purple', event: 'amber', employee: 'orange', course: 'emerald', price: 'amber' };
const TEMPLATE_TOPICS = [
  { title: 'Продукт и интерфейс', ids: ['usability', 'insights', 'cta', 'sus', 'ueq'] },
  { title: 'Клиентский опыт', ids: ['nps', 'csat', 'ces', 'needs', 'purchase'] },
  { title: 'Бренд и цены', ids: ['brand', 'price'] },
  { title: 'Команда, обучение и мероприятия', ids: ['employee', 'course', 'event'] },
];
const TOPIC_BY_TEMPLATE = new Map(TEMPLATE_TOPICS.flatMap(({ title, ids }) => ids.map((id) => [id, title] as const)));

/** Coloured template illustrations: orange flow, emerald bars, amber CTA, purple NPS. */
/** At rest the panels are pale. Over the grey hover of the card they would sink into it, so on hover
 *  each one turns solid in its own colour, and the details inside step up with it. */
const PANEL = {
  orange: 'border-primary/20 bg-selected/50 group-hover:border-primary/50 group-hover:bg-selected',
  emerald: 'border-success/20 bg-success-low/50 group-hover:border-success/50 group-hover:bg-success-low',
  amber: 'border-warning/20 bg-warning-low/50 group-hover:border-warning/50 group-hover:bg-warning-low',
  purple: 'border-violet/20 bg-violet-low/50 group-hover:border-violet/50 group-hover:bg-violet-low',
};

const TemplateMock = ({ tone }: { tone: MockTone }) => {
  if (tone === 'orange') return <div className={`flex size-full select-none flex-col items-center justify-center gap-2 rounded-md border p-2 transition-colors ${PANEL.orange}`} aria-hidden="true">
    <div className="flex h-2 w-4/5 items-center rounded-full bg-selected/60 px-0.5 group-hover:bg-selected"><div className="size-2.5 rounded-full bg-primary shadow-xs" /></div>
    <div className="mt-1 flex items-center gap-2">
      <div className="flex h-6 w-8 items-center justify-center rounded-md border border-primary/60 bg-selected/60 group-hover:bg-background"><div className="h-1 w-4 rounded-xs bg-primary" /></div>
      <div className="h-0.5 w-3 bg-primary/50" />
      <div className="flex h-6 w-8 items-center justify-center rounded-md border border-primary/60 bg-selected/60 group-hover:bg-background"><div className="h-1 w-4 rounded-xs bg-primary" /></div>
    </div>
  </div>;
  if (tone === 'emerald') return <div className={`flex size-full select-none flex-col justify-between rounded-md border p-2 transition-colors ${PANEL.emerald}`} aria-hidden="true">
    <div className="h-1.5 w-10 rounded-xs bg-success/60" />
    <div className="flex h-10 items-end justify-center gap-2 py-1">
      <div className="h-5 w-2.5 rounded-t-xs bg-success/80" /><div className="h-8 w-2.5 rounded-t-xs bg-success" /><div className="h-4 w-2.5 rounded-t-xs bg-success/80" /><div className="h-6 w-2.5 rounded-t-xs bg-success" />
    </div>
    <div className="flex items-center justify-center gap-2">{[0, 1, 2, 3, 4].map((i) => <span key={i} className="size-1.5 rounded-full bg-success" />)}</div>
  </div>;
  if (tone === 'amber') return <div className={`flex size-full select-none flex-col justify-between rounded-md border p-2 transition-colors ${PANEL.amber}`} aria-hidden="true">
    <div className="flex items-center gap-1"><span className="size-2 rounded-full bg-warning" /><div className="h-1 w-8 rounded-xs bg-warning" /></div>
    <div className="my-auto flex justify-center"><div className="flex h-6 items-center justify-center rounded-md bg-warning px-4 shadow-xs"><span className="text-[9px] font-bold uppercase tracking-wider text-[color:var(--primitive-text-always-dark)]">CTA</span></div></div>
    <div className="h-1 w-full rounded-xs bg-warning-low group-hover:bg-warning" />
  </div>;
  return <div className={`flex size-full select-none flex-col justify-between rounded-md border p-2 transition-colors ${PANEL.purple}`} aria-hidden="true">
    <div className="h-1.5 w-12 rounded-xs bg-violet" />
    <div className="my-auto space-y-1.5">
      <div className="h-2 w-full overflow-hidden rounded-full bg-violet-low group-hover:bg-background"><div className="h-full w-4/5 rounded-full bg-violet" /></div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-violet-low group-hover:bg-background"><div className="h-full w-3/5 rounded-full bg-violet" /></div>
    </div>
    <div className="flex items-center justify-between text-[8px] font-semibold text-violet"><span>0</span><span>NPS</span><span>10</span></div>
  </div>;
};

const TEMPLATE_CARD = 'group flex flex-col rounded-xl border border-border bg-card p-2.5 text-left transition-colors hover:bg-card-hover active:bg-card-pressed';

const PreviewQuestions = ({ fields }: { fields: CreateFormFieldPayload[] }) => <ol className="app-template-questions">{fields.map((field, index) => <li key={field.id ?? index}>
  <p>{field.label}{field.required && <span aria-label="Обязательный вопрос"> *</span>}</p>
  {field.children ? <PreviewQuestions fields={field.children} /> : <>
    {field.options && <ul>{field.options.map((option, i) => <li key={typeof option === 'string' ? i : option.id}>{typeof option === 'string' ? option : option.label}</li>)}</ul>}
    {field.type === 'rating' && <small>Шкала от {String(field.config?.min ?? 0)} до {String(field.config?.max ?? 10)}{field.config?.leftLabel ? ` · ${String(field.config.leftLabel)} — ${String(field.config.rightLabel ?? '')}` : ''}</small>}
    {field.type === 'longText' && <small>Развёрнутый ответ</small>}
  </>}
</li>)}</ol>;

const TemplatePreview = ({ template, organizationId, projectId, onClose }: { template: SurveyTemplate; organizationId: string; projectId?: string; onClose: () => void }) => {
  const { canEdit } = useOrganization();
  const { notifySuccess } = useNotifications();
  const navigate = useNavigate();
  const [detail, setDetail] = useState<SurveyTemplateDetail>();
  const [detailFailed, setDetailFailed] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const current = useRef(true);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    current.current = true;
    let active = true;
    getSurveyTemplate(template.id).then((data) => { if (active) { setDetail(data); setDetailFailed(false); } }, () => { if (active) setDetailFailed(true); });
    return () => { active = false; current.current = false; };
  }, [template.id, revision]);
  const create = async () => {
    if (saving.current || !canEdit || !detail || detailFailed) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      const survey = await createSurveyFromTemplate({
        name: detail.name,
        template_id: detail.id,
        organization_id: organizationId,
        project_id: projectId,
      });
      if (current.current) { notifySuccess('Черновик создан'); navigate(`/surveys/${survey.id}/edit`); }
    } catch { if (current.current) setError('Не удалось создать опрос. Попробуйте ещё раз.'); }
    finally { saving.current = false; if (current.current) setBusy(false); }
  };
  const { name, description } = detail ?? template;
  return <Dialog open onOpenChange={(next) => { if (!next && !busy) onClose(); }}>
    <DialogContent className="sv-ui flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-[720px]" showCloseButton={!busy}>
      <DialogHeader className="shrink-0 px-5 pt-4 pr-12 pb-4">
        <DialogTitle className="break-words text-base font-semibold">{name}</DialogTitle>
        <DialogDescription className="break-words text-xs">{description}</DialogDescription>
      </DialogHeader>
      <div className="min-h-0 overflow-y-auto px-5 pb-4">
        {detailFailed ? (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-destructive/40 p-3 text-xs text-destructive">
            <span>Не удалось загрузить вопросы</span>
            <Button variant="outline" size="sm" onClick={() => setRevision((v) => v + 1)}>Повторить</Button>
          </div>
        ) : detail ? (
          <section aria-label="Вопросы" className="space-y-2">
            <h3 className="text-sm font-semibold">Вопросы</h3>
            {detail.pages.map((page) => (
              <div key={page.id}>
                {detail.pages.length > 1 && page.title && <h4 className="text-sm font-medium">{page.title}</h4>}
                <PreviewQuestions fields={page.fields} />
              </div>
            ))}
            {(template.id === 'sus' || template.id === 'ueq') && <p className="text-xs text-muted-foreground">Перед публикацией результатов проверьте соответствие формулировок валидированной русской версии {template.id.toUpperCase()}.</p>}
          </section>
        ) : (
          <div className="space-y-2" role="status" aria-label="Загрузка вопросов">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-3/5" />
          </div>
        )}
      </div>
      {error && <div role="alert" className="mx-5 mb-3 rounded-lg border border-destructive/40 p-3 text-xs text-destructive">{error}</div>}
      {canEdit && (
        <DialogFooter className="m-0 shrink-0">
          <Button type="button" size="sm" aria-busy={busy} disabled={busy || !detail || detailFailed} onClick={() => void create()}>
            Создать опрос
          </Button>
        </DialogFooter>
      )}
    </DialogContent>
  </Dialog>;
};

export const TemplateGallery = ({ projectId, recommendations }: {
  projectId?: string;
  recommendations?: TemplateRecommendation[];
}) => {
  const { activeOrganization } = useOrganization();
  const [templates, setTemplates] = useState<SurveyTemplate[]>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<SurveyTemplate>();
  const trigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (recommendations) return;
    let active = true;
    getSurveyTemplates().then((data) => { if (active) { setTemplates(data); setFailed(false); } }, () => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [revision, recommendations]);

  const choose = (template: SurveyTemplate, button: HTMLButtonElement) => {
    trigger.current = button;
    setSelected(template);
  };

  const renderCard = (template: SurveyTemplate, index: number) => (
    <button type="button" className={TEMPLATE_CARD} key={template.id} onClick={(event) => choose(template, event.currentTarget)}>
      <span className="relative flex h-24 w-full items-center justify-center p-2"><TemplateMock tone={TONE_BY_TEMPLATE[template.id] ?? TONES[index % TONES.length]} /></span>
      <span className="px-1 pt-2 text-sm font-medium leading-snug text-foreground">{template.name}</span>
      <span className="px-1 pt-1 text-xs leading-snug text-muted-foreground">{template.description} · {template.questions_count} вопр.</span>
    </button>
  );

  const renderTopics = (items: SurveyTemplate[]) => {
    const topics = new Map<string, SurveyTemplate[]>([
      ...TEMPLATE_TOPICS.map(({ title }) => [title, []] as [string, SurveyTemplate[]]),
      ['Другие шаблоны', []],
    ]);
    for (const template of items) topics.get(TOPIC_BY_TEMPLATE.get(template.id) ?? 'Другие шаблоны')?.push(template);

    return <div className="@container space-y-5">
      {[...topics].filter(([, entries]) => entries.length > 0).map(([title, entries]) => <section key={title} className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <div className="grid grid-cols-1 gap-3 @[360px]:grid-cols-2 @[620px]:grid-cols-3 @[820px]:grid-cols-4 @[960px]:grid-cols-5">{entries.map(renderCard)}</div>
      </section>)}
    </div>;
  };

  return <>
    {recommendations ? (
      <div className="space-y-2">
        {recommendations.map((item, index) => (
          <button type="button" key={item.id} onClick={event => choose(item, event.currentTarget)}
            className="flex w-full items-center gap-3 rounded-xl bg-fill p-3 text-left transition-colors hover:bg-fill-hover">
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              {index === 0 && <span className="text-xs font-medium text-on-selected">Лучшее совпадение</span>}
              <span className="text-sm font-semibold text-foreground">{item.name} · {item.questions_count} вопр.</span>
              <span className="text-sm leading-5 text-muted-foreground">{item.reason}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
        ))}
      </div>
    ) : failed ? (
      <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-destructive/40 p-4 text-sm text-destructive">
        <span>Не удалось загрузить шаблоны опросов</span>
        <Button variant="outline" size="sm" onClick={() => setRevision((v) => v + 1)}>Повторить</Button>
      </div>
    ) : !templates ? (
      <div className="space-y-3" role="status" aria-label="Загрузка шаблонов">
        <Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-2/3" />
      </div>
    ) : templates.length ? renderTopics(templates) : <p className="text-sm text-muted-foreground">Шаблонов пока нет</p>}
    {selected && activeOrganization && <TemplatePreview key={`${activeOrganization.id}:${selected.id}`} template={selected} organizationId={activeOrganization.id} projectId={projectId} onClose={() => { setSelected(undefined); requestAnimationFrame(() => trigger.current?.focus()); }} />}
  </>;
};
