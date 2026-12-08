import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, LayoutTemplate, Loader2, PencilLine, Sparkles } from 'lucide-react';
import { createSurveyFromTemplate, getSurveyTemplates, type SurveyTemplate } from '../../api/surveyTemplates.api';
import { useOrganization } from '../../hooks/organization.hooks';
import { BottomSheetContent } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { AiGlow } from '../AiGlow';
import { IS_CLASSIC } from '../../config/design';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { cn } from '@/lib/utils';

// The hover background stays opaque: behind the AI card glows a halo that a see-through card would show
const OPTION_CARD =
  'group flex min-h-28 flex-col items-start gap-2 rounded-xl border border-border bg-card p-4 text-left transition-colors hover:border-primary/60 hover:bg-[color-mix(in_srgb,var(--muted)_40%,var(--card))] focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50';

const OptionIcon = ({ children }: { children: ReactNode }) => (
  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary" aria-hidden="true">{children}</span>
);

/** Ways to start a study: AI and manual side by side, the list of templates under them.
 *  A template creates the draft right away and opens it in the form builder. */
export const CreateResearchDialog = ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) => {
  const navigate = useNavigate();
  const { activeOrganization } = useOrganization();
  const [templates, setTemplates] = useState<SurveyTemplate[]>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [creatingId, setCreatingId] = useState<string>();
  const [error, setError] = useState('');
  const mounted = useRef(true);
  const isPhone = useMediaQuery('(max-width: 767px)');
  const sheet = !IS_CLASSIC && isPhone;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!open || templates) return;
    let active = true;
    getSurveyTemplates().then(
      (data) => { if (active) { setTemplates(data); setFailed(false); } },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, [open, templates, revision]);

  const busy = creatingId !== undefined;
  const close = () => {
    if (busy) return false;
    setError('');
    onOpenChange(false);
    return true;
  };
  // The sheet shows a few templates and leads to the rest; the desktop dialog lists them all in a scrolling box
  const listed = sheet ? templates?.slice(0, 5) : templates;

  const go = (path: string) => {
    onOpenChange(false);
    navigate(path);
  };

  const createFromTemplate = async (template: SurveyTemplate) => {
    if (busy || !activeOrganization) return;
    setCreatingId(template.id);
    setError('');
    try {
      const survey = await createSurveyFromTemplate({ name: template.name, template_id: template.id, organization_id: activeOrganization.id });
      if (!mounted.current) return;
      onOpenChange(false);
      navigate(`/surveys/${survey.id}/edit`);
    } catch {
      if (mounted.current) setError('Не удалось создать черновик из шаблона. Проверьте подключение и доступные лимиты, затем повторите попытку.');
    } finally {
      if (mounted.current) setCreatingId(undefined);
    }
  };

  const body = (
    <>
      <DialogHeader className={sheet ? 'pb-1' : undefined}>
        <DialogTitle className="text-base font-semibold">Новое исследование</DialogTitle>
        {!sheet && <DialogDescription className="text-xs">Выберите, с чего начать</DialogDescription>}
      </DialogHeader>

      <div className={cn('grid shrink-0 grid-cols-1 sm:grid-cols-2', sheet ? 'gap-2' : 'gap-3')}>
        {/* The same running orange light as the AI buttons of the survey page and the editor */}
        <button type="button" className={`${OPTION_CARD} survey-ai-glow`} disabled={busy} onClick={() => go('/surveys/create')}>
          <AiGlow />
          <OptionIcon><Sparkles className="size-5" /></OptionIcon>
          <span className="text-sm font-semibold text-foreground">С помощью ИИ</span>
          <span className="text-xs leading-snug text-muted-foreground">Опишите, что хотите узнать, и ИИ предложит вопросы</span>
        </button>
        <button type="button" className={OPTION_CARD} disabled={busy} onClick={() => go('/surveys/create?mode=manual')}>
          <OptionIcon><PencilLine className="size-5" /></OptionIcon>
          <span className="text-sm font-semibold text-foreground">Вручную</span>
          <span className="text-xs leading-snug text-muted-foreground">Соберите анкету из полей в конструкторе</span>
        </button>
      </div>

      <section className="shrink-0 rounded-xl border border-border bg-card p-4" aria-labelledby="create-research-templates">
        <div className="mb-3 flex items-center gap-2">
          <OptionIcon><LayoutTemplate className="size-5" /></OptionIcon>
          <div>
            <h3 id="create-research-templates" className="text-sm font-semibold text-foreground">Из шаблона</h3>
            <p className="text-xs text-muted-foreground">Готовая анкета откроется в конструкторе</p>
          </div>
        </div>

        {failed ? (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-destructive/40 p-3 text-xs text-destructive">
            <span>Не удалось загрузить шаблоны</span>
            <Button variant="outline" size="sm" onClick={() => { setTemplates(undefined); setRevision((v) => v + 1); }}>Повторить</Button>
          </div>
        ) : !templates ? (
          <div className="space-y-2" role="status" aria-label="Загрузка шаблонов">
            <Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-4/5" />
          </div>
        ) : (
          <ul className={cn('-mx-1', !sheet && 'max-h-72 overflow-y-auto')}>
            {listed?.map((template) => (
              <li key={template.id}>
                <button
                  type="button"
                  disabled={busy}
                  aria-busy={creatingId === template.id}
                  onClick={() => void createFromTemplate(template)}
                  className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-default disabled:opacity-60"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{template.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{template.description} · {template.questions_count} вопр.</span>
                  </span>
                  {creatingId === template.id
                    ? <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" aria-label="Создаём черновик" />
                    : <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
        )}

        {sheet && <Button variant="outline" className="mt-3 h-8 w-full rounded-lg px-3.5 text-xs font-semibold" disabled={busy} onClick={() => go('/surveys/templates')}>Все шаблоны</Button>}

        {error && <div role="alert" className="mt-3 rounded-lg border border-destructive/40 p-3 text-xs text-destructive">{error}</div>}
      </section>
    </>
  );

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) { setError(''); onOpenChange(next); } }}>
      {sheet ? <BottomSheetContent close={close}>{body}</BottomSheetContent> : (
        /* A single column that may shrink: the one-line template descriptions would otherwise widen the dialog */
        <DialogContent className={cn('sv-ui max-h-[90vh] gap-5 overflow-y-auto sm:max-w-[640px]', !IS_CLASSIC && 'grid-cols-1')} showCloseButton={!busy}>
          {body}
        </DialogContent>
      )}
    </Dialog>
  );
};
