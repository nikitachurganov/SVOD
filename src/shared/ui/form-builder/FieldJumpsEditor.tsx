import { useRef, useState } from 'react';
import { Eye, GitPullRequest, Split, Trash2 } from 'lucide-react';
import { AppTooltip } from '@/shared/ui/AppTooltip';
import { Drawer } from '@/components/ui/drawer';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { AppButton } from '../AppButton';
import { conditionUsage, isEnding, questionLogic, type QuestionLogic, type Rule } from '../../survey-logic/surveyLogic';
import { newCondition, questionList, targetOptions, validCondition, withQuestionLogic } from '../../survey-logic/surveyLogicEditor';
import type { FormFieldInstance, FormPageInstance } from '../../types/form-builder.types';
import { AddLogicButton, ConditionEditor, RuleSelect } from './ConditionEditor';
import { useSurveyLogic, type SurveyLogicContextValue } from './SurveyLogicContext';
import './FieldJumpsEditor.css';

interface FieldJumpsEditorProps {
  field: FormFieldInstance;
  onChange: (changes: Partial<FormFieldInstance>) => void;
}

export function FieldJumpsEditor({ field, onChange }: FieldJumpsEditorProps) {
  const survey = useSurveyLogic();
  const [open, setOpen] = useState(false);
  if (!survey || isEnding(survey.pages[survey.pageIndex])) return null;
  const logic = questionLogic(field);
  const configured = !!(logic.show.length || logic.branches.length || logic.fallback);
  return (
    <>
      <AppTooltip title="Условия" disableHoverableContent>
        <IconButton
          aria-label="Условия"
          aria-haspopup="dialog"
          variant={configured ? 'secondary' : 'ghost'}
          size="sm"
          className={configured ? 'text-primary' : undefined}
          onClick={() => setOpen(true)}
        >
          <Split className="rotate-90" />
        </IconButton>
      </AppTooltip>
      {open && (
        <ConditionsDrawer
          survey={survey}
          field={field}
          initial={logic}
          onChange={onChange}
          afterClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

interface ConditionsDrawerProps extends FieldJumpsEditorProps {
  survey: SurveyLogicContextValue;
  initial: QuestionLogic;
  afterClose: () => void;
}

const CREATE_ENDING = '__create_ending__';

function ConditionsDrawer({ survey, field, initial, onChange, afterClose }: ConditionsDrawerProps) {
  const [open, setOpen] = useState(true);
  const onClose = () => setOpen(false);
  const [draft, setDraft] = useState(initial);
  const addedRule = useRef<Rule | null>(null);
  const [endings, setEndings] = useState<FormPageInstance[]>([]);
  const [validate, setValidate] = useState(false);
  const questions = questionList(survey.pages);
  const index = questions.findIndex((q) => q.id === field.id);
  const previous = questions.slice(0, index);
  const throughCurrent = questions.slice(0, index + 1);
  const targets = targetOptions([...survey.pages, ...endings], survey.pageIndex);
  const targetIds = new Set(targets.map((target) => target.value));
  const selectedIds = new Set([...draft.branches.map((rule) => rule.target), draft.fallback]);
  const selectedEndings = endings.filter((page) => selectedIds.has(page.id));
  const count = draft.branches.length + draft.show.length;
  const transitions = conditionUsage(draft.branches, throughCurrent);
  const display = conditionUsage(draft.show, previous);
  const hasDuplicates = transitions.duplicates.size > 0 || display.duplicates.size > 0;
  const validRule = (rule: Rule, sources: FormFieldInstance[]) =>
    rule.conditions.every((condition) => validCondition(condition, sources));
  const valid = draft.show.every((rule) => validRule(rule, previous))
    && draft.branches.every((rule) => targetIds.has(rule.target) && validRule(rule, throughCurrent))
    && (!draft.fallback || targetIds.has(draft.fallback))
    && selectedEndings.every((page) => page.fields[0].label.trim());

  const save = () => {
    if (hasDuplicates) return;
    if (!valid) {
      setValidate(true);
      return;
    }
    onChange({ config: withQuestionLogic(field, draft) });
    if (selectedEndings.length) survey.addEndings(selectedEndings);
    onClose();
  };

  function destination(target: string, change: (next: string) => void, fallback = false) {
    const ending = endings.find((page) => page.id === target);
    return (
      <div className="condition-destination">
        <RuleSelect
          label={fallback ? 'Во всех остальных случаях' : 'Переход к'}
          value={target}
          placeholder="Выберите страницу"
          invalid={validate && !target}
          options={[
            ...(fallback ? [{ value: '__default__', label: 'По настройкам страницы' }] : []),
            ...targets,
            { value: CREATE_ENDING, label: 'Создать экран завершения' },
          ]}
          onChange={(value) => {
            if (value !== CREATE_ENDING) {
              change(value);
              return;
            }
            const id = crypto.randomUUID();
            setEndings([...endings, {
              id, title: 'Завершение', ending: true,
              fields: [{
                id: crypto.randomUUID(), type: 'textBlock', required: false,
                label: 'Спасибо за участие!', description: '',
              }],
            }]);
            change(id);
          }}
        />
        {ending && (
          <label className="grid gap-1">
            Заголовок экрана завершения
            <Input
              background="gray"
              size="small"
              value={ending.fields[0].label}
              aria-invalid={validate && !ending.fields[0].label.trim()}
              onChange={(e) => setEndings(endings.map((item) => item.id === ending.id
                ? { ...ending, fields: [{ ...ending.fields[0], label: e.target.value }] }
                : item))}
            />
          </label>
        )}
      </div>
    );
  }

  const addShow = () => {
    const rule = { conditions: [newCondition(previous[previous.length - 1])] };
    addedRule.current = rule;
    setDraft({ ...draft, show: [...draft.show, rule] });
  };
  const addBranch = () => {
    const rule = { target: '', conditions: [newCondition(field)] };
    addedRule.current = rule;
    setDraft({ ...draft, branches: [...draft.branches, rule] });
  };
  const revealAddedRule = (rule: Rule) => (node: HTMLDivElement | null) => {
    if (node && rule === addedRule.current) {
      addedRule.current = null;
      node.scrollIntoView({ block: 'nearest' });
    }
  };
  const title = field.label.trim() || 'Без названия';

  return (
    <Drawer
      open={open}
      size={620}
      title={
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1">
          <GitPullRequest size={20} aria-hidden />
          <span>Логический переход</span>
          <span className="col-start-2 line-clamp-3 text-sm font-normal text-muted-foreground" title={title}>{title}</span>
        </div>
      }
      className="conditions-drawer"
      footerBackground="surface"
      bodyStyle={{ display: 'flex', flexDirection: 'column' }}
      onClose={onClose}
      afterOpenChange={(visible) => { if (!visible) afterClose(); }}
      footer={
        <div className="conditions-footer">
          <AppButton
            className="me-auto"
            size="small"
            type="text"
            aria-label="Удалить логику"
            title="Удалить логику"
            icon={<Trash2 />}
            disabled={!count && !draft.fallback}
            onClick={() => {
              setDraft({ show: [], branches: [] });
              setEndings([]);
              setValidate(false);
            }}
          >
            <span className="logic-clear-label">Удалить логику</span>
          </AppButton>
          <AppButton size="small" type="outline" onClick={onClose}>Отмена</AppButton>
          <AppButton size="small" type="primary" disabled={hasDuplicates} onClick={save}>Сохранить</AppButton>
        </div>
      }
    >
      <div className="conditions-layout">
        {(previous.length > 0 || draft.show.length > 0) && (
          <section className="logic-group">
            <header>
              <Eye size={20} />
              <strong>Показ вопроса</strong>
              <p>Показывать вопрос, если выполнено хотя бы одно правило.</p>
            </header>
            {draft.show.map((rule, i) => (
              <div className="condition-card" key={i} ref={revealAddedRule(rule)}>
                <ConditionEditor
                  rule={rule}
                  sources={previous}
                  usage={display}
                  duplicate={display.duplicates.has(i)}
                  validate={validate}
                  onChange={(next) => setDraft({ ...draft, show: draft.show.map((r, j) => i === j ? next : r) })}
                  onDelete={() => setDraft({ ...draft, show: draft.show.filter((_, j) => i !== j) })}
                />
              </div>
            ))}
            {previous.length > 0 && <AddLogicButton label="Добавить условие показа" onClick={addShow} />}
          </section>
        )}
        <section className="logic-group" aria-label="Переходы между страницами">
          {draft.branches.map((rule, i) => {
            const update = (patch: Partial<typeof rule>) =>
              setDraft({ ...draft, branches: draft.branches.map((r, j) => i === j ? { ...r, ...patch } : r) });
            return (
              <div className="condition-card" key={i} ref={revealAddedRule(rule)}>
                <ConditionEditor
                  rule={rule}
                  sources={throughCurrent}
                  usage={transitions}
                  duplicate={transitions.duplicates.has(i)}
                  validate={validate}
                  onChange={update}
                  onDelete={() => {
                    const branches = draft.branches.filter((_, j) => i !== j);
                    setDraft({ ...draft, branches, fallback: branches.length ? draft.fallback : undefined });
                  }}
                />
                <div className="condition-action"><span>Перейти к</span>{destination(rule.target, (target) => update({ target }))}</div>
              </div>
            );
          })}
          <AppButton type="dashed" size="small" className="justify-self-start" onClick={addBranch}>
            Добавить переход
          </AppButton>
          {(draft.branches.length > 0 || draft.fallback) && (
            <div className="condition-action">
              <div className="condition-heading">
                <span>Если ничего не подошло, перейти к</span>
              </div>
              {destination(
                draft.fallback || '__default__',
                (target) => setDraft({ ...draft, fallback: target === '__default__' ? undefined : target }),
                true,
              )}
            </div>
          )}
        </section>
      </div>
      {validate && !valid && (
        <div role="alert" className="px-4 py-2 text-destructive">Заполните условия и выберите доступные страницы.</div>
      )}
    </Drawer>
  );
}
