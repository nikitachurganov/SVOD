import { Fragment, useId, useState } from 'react';
import { ChevronDown, Plus, Trash2, X } from 'lucide-react';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs } from '@/components/ui/tabs';
import { fieldOptions, type conditionUsage, type Condition, type Operator, type Rule } from '../../survey-logic/surveyLogic';
import { newCondition, operatorsFor, validCondition, type TargetOption } from '../../survey-logic/surveyLogicEditor';
import type { FormFieldInstance } from '../../types/form-builder.types';

const labels: Record<Operator, string> = {
  eq: 'равно', neq: 'не равно', gt: 'больше', lt: 'меньше', contains: 'содержит',
  answered: 'имеет ответ', empty: 'нет ответа',
};

export function AddLogicButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <IconButton
      type="button"
      variant="dashed"
      size="sm"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    ><Plus /></IconButton>
  );
}

interface RuleSelectProps {
  label: string;
  placeholder?: string;
  value: string;
  options: TargetOption[];
  onChange: (value: string) => void;
  invalid?: boolean;
}
export function RuleSelect({ label, placeholder, value, options, onChange, invalid }: RuleSelectProps) {
  const unknown = !!value && !options.some((option) => option.value === value);
  return (
    <Select value={unknown ? '' : value} onValueChange={onChange} disabled={!options.length}>
      <SelectTrigger
        aria-label={label}
        title={options.find((option) => option.value === value)?.label}
        size="small"
        background="gray"
        className="w-full min-w-0"
        aria-invalid={invalid || unknown || undefined}
      >
        <SelectValue placeholder={unknown ? 'Выберите заново' : placeholder} />
      </SelectTrigger>
      <SelectContent position="popper" align="start" className="w-(--radix-select-trigger-width) min-w-48">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
interface ConditionEditorProps {
  sources: FormFieldInstance[];
  rule: Rule;
  onChange: (rule: Rule) => void;
  onDelete: () => void;
  validate: boolean;
  usage: ReturnType<typeof conditionUsage>;
  duplicate: boolean;
}
export function ConditionEditor({ sources, rule, onChange, onDelete, validate, usage, duplicate }: ConditionEditorProps) {
  const listId = useId();
  const [collapsedRule, setCollapsedRule] = useState<Rule | null>(null);
  const hasError = duplicate || (validate && rule.conditions.some((c) => !validCondition(c, sources)));
  const expanded = collapsedRule !== rule || hasError;
  const questions = sources.map((source) => ({
    value: source.id,
    label: source.label.trim() || 'Без названия',
  }));
  const update = (index: number, patch: Partial<Condition>) =>
    onChange({ ...rule, conditions: rule.conditions.map((c, i) => i === index ? { ...c, ...patch } : c) });
  const summary = expanded ? '' : rule.conditions.map((condition) => {
    const source = sources.find((q) => q.id === condition.fieldId);
    if (!source) return 'Выберите вопрос';
    const options = fieldOptions(source);
    const answer = options.length ? options.find((opt) => opt.id === condition.value)?.label : condition.value;
    const unary = condition.operator === 'answered' || condition.operator === 'empty';
    const question = source.label.trim() || 'Без названия';
    const operator = labels[condition.operator]?.toLowerCase();
    if (unary) return `«${question}» — ${operator}`;
    if (!answer?.trim()) return `«${question}» — значение не задано`;
    return `«${question}» ${operator} ${answer}`;
  }).join(rule.match === 'any' ? ' или ' : ' и ');
  return (
    <>
      <div className="condition-heading">
        <span>{expanded ? 'Если…' : 'Если'}</span>
        {expanded ? <div className="flex-1" /> : (
          <button type="button" className="condition-summary" title={summary} onClick={() => setCollapsedRule(null)}>
            {summary}
          </button>
        )}
        <IconButton
          variant="ghost"
          size="sm"
          aria-label="Удалить правило"
          className="hover:text-destructive"
          onClick={onDelete}
        ><Trash2 /></IconButton>
        <IconButton
          variant="ghost"
          size="sm"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-label={expanded ? 'Свернуть условия' : 'Развернуть условия'}
          disabled={hasError}
          onClick={() => setCollapsedRule(expanded ? rule : null)}
        ><ChevronDown className={`motion-safe:transition-transform motion-safe:duration-200 ${expanded ? 'rotate-180' : ''}`} /></IconButton>
      </div>
      <div id={listId} className="condition-collapse" inert={!expanded}>
        <div className="condition-body">
          {rule.conditions.map((condition, index) => {
            const source = sources.find((field) => field.id === condition.fieldId);
            const options = source ? fieldOptions(source) : [];
            const available = options
              .map((option, i) => ({ value: option.id, label: option.label || `Вариант ${i + 1}` }))
              .filter(({ value }) => value === condition.value || !usage.isUsed({ ...condition, value }));
            const operators = source ? operatorsFor(source) : [];
            const invalid = validate && !validCondition(condition, sources);
            const needsValue = condition.operator !== 'empty' && condition.operator !== 'answered';
            const numeric = source?.type === 'number' || source?.type === 'rating';
            return (
              <Fragment key={index}>
                {index === 1 && (
                  <div className="condition-divider">
                    <Tabs<'all' | 'any'>
                      aria-label="Как объединить условия"
                      variant="compact"
                      size="small"
                      options={[{ value: 'all', label: 'и' }, { value: 'any', label: 'или' }]}
                      value={rule.match ?? 'all'}
                      onValueChange={(match) => onChange({ ...rule, match })}
                    />
                  </div>
                )}
                {index > 1 && <div className="condition-divider"><span>{rule.match === 'any' ? 'или' : 'и'}</span></div>}
                <div className="condition-row" data-multiple={rule.conditions.length > 1}>
                  <RuleSelect
                    label="Вопрос для условия"
                    value={condition.fieldId}
                    options={questions}
                    onChange={(id) => update(index, newCondition(sources.find((field) => field.id === id)!))}
                  />
                  {source && (
                    <div className="condition-comparison">
                      <RuleSelect
                        label="Оператор"
                        value={condition.operator}
                        options={operators.map((op) => ({ value: op, label: labels[op] }))}
                        onChange={(op) => update(index, { operator: op as Operator })}
                      />
                      {needsValue && (options.length ? (
                        <RuleSelect
                          label="Ответ"
                          placeholder={available.length ? 'Выберите ответ' : 'Все ответы заняты'}
                          value={condition.value}
                          invalid={invalid}
                          options={available}
                          onChange={(value) => update(index, { value })}
                        />
                      ) : (
                        <Input
                          background="gray"
                          aria-label="Значение ответа"
                          size="small"
                          type={numeric ? 'number' : 'text'}
                          placeholder={numeric ? 'Введите число' : 'Введите ответ'}
                          value={condition.value}
                          aria-invalid={invalid || undefined}
                          onChange={(e) => update(index, { value: e.target.value })}
                        />
                      ))}
                    </div>
                  )}
                  {rule.conditions.length > 1 && (
                    <IconButton
                      variant="ghost"
                      size="sm"
                      aria-label="Удалить условие"
                      onClick={() => onChange({ ...rule, conditions: rule.conditions.filter((_, i) => i !== index) })}
                    >
                      <X />
                    </IconButton>
                  )}
                </div>
                {usage.repeated.has(condition) && (
                  <div role="alert" className={duplicate ? 'text-sm text-destructive' : 'text-sm text-muted-foreground'}>
                    {duplicate
                      ? 'Такое условие уже есть. Измените его или удалите повтор.'
                      : 'Это условие уже используется в другом правиле.'}
                  </div>
                )}
              </Fragment>
            );
          })}
          <AddLogicButton
            label="Добавить условие"
            disabled={!sources.length}
            onClick={() => onChange({ ...rule, conditions: [...rule.conditions, newCondition(sources[sources.length - 1])] })}
          />
        </div>
      </div>
    </>
  );
}
