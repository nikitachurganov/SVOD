import { useEffect, useRef, useState } from 'react';
import { Drawer } from 'antd';
import { BookOpen, Tag as TagIcon, TriangleAlert, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tag } from '@/components/ui/tag';
import { cn } from '@/lib/utils';
import {
  getMethodologyCatalog,
  type MethodologyCatalog,
  type MethodologyItem,
  type SurveyDetail,
} from '../../api/surveys.api';

type Topic =
  | { kind: 'category' }
  | { kind: 'methodology'; method: MethodologyItem }
  | { kind: 'warnings' };

type CatalogResult = { data: MethodologyCatalog; failed: false } | { failed: true };

interface Props {
  survey: Pick<SurveyDetail, 'category_id' | 'category_name' | 'methodology_summary'>;
  onOpenReport: () => void;
  className?: string;
}

export const SurveyMethodologyTags = ({ survey, onOpenReport, className }: Props) => {
  const [topic, setTopic] = useState<Topic | null>(null);
  const [open, setOpen] = useState(false);
  const [catalog, setCatalog] = useState<CatalogResult>();
  const trigger = useRef<HTMLButtonElement>(null);
  const reportRequested = useRef(false);

  const summary = survey.methodology_summary;
  const categoryName = summary?.category_name || survey.category_name;
  const categoryId = summary?.category_id || survey.category_id;
  const methods = summary?.methodologies ?? [];
  const warnings = summary?.warnings ?? [];
  const needsCatalog = open && (topic?.kind === 'methodology' || (topic?.kind === 'category' && !!categoryId));

  useEffect(() => {
    if (!needsCatalog || catalog) return;
    let active = true;
    getMethodologyCatalog().then(
      (data) => { if (active) setCatalog({ data, failed: false }); },
      () => { if (active) setCatalog({ failed: true }); },
    );
    return () => { active = false; };
  }, [needsCatalog, catalog]);

  if (!categoryName && !methods.length && !warnings.length) return null;

  const show = (next: Topic, button: HTMLButtonElement) => {
    trigger.current = button;
    setTopic(next);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };
  const reference = catalog?.failed === false ? catalog.data : undefined;
  const category = reference?.categories.find((item) => item.id === categoryId);
  const method = topic?.kind === 'methodology' ? topic.method : undefined;
  const methodReference = method && reference?.methodologies.find((item) => item.id === method.id);
  const title = topic?.kind === 'category'
    ? categoryName
    : method?.name ?? 'Замечания к формулировкам';

  return (
    <>
      <div role="group" aria-label="Тип и методики теста" className={cn('sv-ui flex min-w-0 flex-wrap items-center gap-2', className)}>
        {categoryName && (
          <Tag interactive size="lg" aria-haspopup="dialog" onClick={(event) => show({ kind: 'category' }, event.currentTarget)}>
            <TagIcon aria-hidden="true" />
            <span className="min-w-0 break-words"><span className="text-muted-foreground">Тип: </span>{categoryName}</span>
          </Tag>
        )}
        {methods.map((item) => (
          <Tag key={item.id} interactive size="lg" aria-haspopup="dialog" onClick={(event) => show({ kind: 'methodology', method: item }, event.currentTarget)}>
            <BookOpen aria-hidden="true" />
            <span className="min-w-0 break-words"><span className="text-muted-foreground">Методика: </span>{item.name}</span>
          </Tag>
        ))}
        {warnings.length > 0 && (
          <Tag interactive size="lg" tone="warning" aria-haspopup="dialog" onClick={(event) => show({ kind: 'warnings' }, event.currentTarget)}>
            <TriangleAlert aria-hidden="true" />
            Замечания ({warnings.length})
          </Tag>
        )}
      </div>
      <Drawer
        open={open}
        title={title}
        size="min(400px, calc(100% - 32px))"
        closable={{ placement: 'end', closeIcon: <X size={16} aria-hidden="true" />, 'aria-label': 'Закрыть справку' }}
        mask={{ blur: false }}
        classNames={{
          section: 'overflow-hidden rounded-[var(--app-radius-md)] border border-solid border-border bg-popover shadow-[var(--app-elevation-3)]',
          header: 'border-b-border px-4 py-3',
          title: 'min-w-0 text-base leading-6 font-medium break-words text-foreground',
          close: 'size-8 rounded-lg text-foreground hover:bg-fill-hover',
          body: 'p-4',
          footer: 'border-t-border bg-muted p-4',
        }}
        styles={{
          wrapper: { insetBlock: 16, insetInlineEnd: 16, boxShadow: 'none' },
          mask: { background: 'var(--app-overlay)' },
        }}
        focusable={{ trap: true, focusTriggerAfterClose: false }}
        onClose={close}
        afterOpenChange={(visible) => {
          if (visible || !reportRequested.current) return;
          reportRequested.current = false;
          requestAnimationFrame(onOpenReport);
        }}
        footer={
          summary && (
            <div className="sv-ui flex justify-end">
              <Button type="button" variant="outline" onClick={() => {
                reportRequested.current = true;
                close();
              }}>
                <BookOpen aria-hidden="true" />
                Подробный обзор методик
              </Button>
            </div>
          )
        }
      >
        <div className="sv-ui flex flex-col gap-4 break-words text-sm leading-5 text-foreground">
          {topic?.kind === 'category' && (
            <>
              {category?.goal && <p className="m-0">{category.goal}</p>}
              {!!summary?.goals.length && (
                <section>
                  <h3 className="mb-1.5 font-semibold">Цели теста</h3>
                  <ul className="m-0 list-disc space-y-1 pl-5">
                    {summary.goals.map((goal, index) => <li key={index}>{goal}</li>)}
                  </ul>
                </section>
              )}
              {summary?.standards_note && (
                <section>
                  <h3 className="mb-1.5 font-semibold">Стандарты</h3>
                  <p className="m-0 text-muted-foreground">{summary.standards_note}</p>
                </section>
              )}
            </>
          )}
          {method && (
            <>
              <p className="m-0">{method.summary}</p>
              {methodReference?.when_to_use && (
                <section>
                  <h3 className="mb-1.5 font-semibold">Когда применять</h3>
                  <p className="m-0 text-muted-foreground">{methodReference.when_to_use}</p>
                </section>
              )}
              <section>
                <h3 className="mb-1.5 font-semibold">В этом тесте</h3>
                <p className="m-0 text-muted-foreground">
                  {method.survey_level ? 'Методика применяется ко всему опросу.' : `Вопросов по методике — ${method.questions_count}.`}
                </p>
              </section>
            </>
          )}
          {topic?.kind === 'warnings' && (
            <ul className="m-0 list-disc space-y-3 pl-5">
              {warnings.map((warning, index) => (
                <li key={`${warning.rule}-${index}`}>
                  {warning.field && <span className="block font-medium">{warning.field}</span>}
                  <span>{warning.message}</span>
                </li>
              ))}
            </ul>
          )}
          {needsCatalog && !catalog && <p role="status" className="m-0 text-muted-foreground">Загружаем справку…</p>}
          {needsCatalog && catalog?.failed && (
            <div role="status" className="flex flex-wrap items-center gap-2">
              <span className="text-muted-foreground">Не удалось загрузить справку.</span>
              <Button type="button" variant="outline" size="sm" onClick={() => setCatalog(undefined)}>Повторить</Button>
            </div>
          )}
        </div>
      </Drawer>
    </>
  );
};
