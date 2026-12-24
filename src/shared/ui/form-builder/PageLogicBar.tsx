import { AppTooltip } from '@/shared/ui/AppTooltip';
import { Tag } from '@/components/ui/tag';
import { Switch } from '@/components/ui/fields/choices';
import { useId } from 'react';
import { IS_CLASSIC } from '@/shared/config/design';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';

import type { FormPageInstance } from '../../types/form-builder.types';
import { isEnding } from '../../survey-logic/surveyLogic';
import {
  incomingJumps,
  pageLabel,
  targetOptions,
  type LogicProblem,
} from '../../survey-logic/surveyLogicEditor';
import { canvasCardStyle, CANVAS_CARD_BORDER } from './canvasStyle';
import { TransitionSelect } from './TransitionSelect';

interface PageLogicBarProps {
  pages: FormPageInstance[];
  pageIndex: number;
  problems: LogicProblem[];
  onChange: (changes: Partial<FormPageInstance>) => void;
}

/** Above the questions of a survey page: where it leads, what leads here, ending screen switch */
export const PageLogicBar = ({ pages, pageIndex, problems, onChange }: PageLogicBarProps) => {
  const nextId = useId();
  const page = pages[pageIndex];
  if (!page) return null;
  const ending = isEnding(page);
  const incoming = incomingJumps(pages, page.id);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8px)', marginBottom: IS_CLASSIC ? 12 : 'var(--space-20px)' }}>
      <div
        style={{
          display: ending && !IS_CLASSIC && incoming.length === 0 ? 'none' : 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 'var(--space-8px) var(--space-16px)',
          padding: IS_CLASSIC ? '10px 16px' : 'var(--space-8px) var(--space-8px) var(--space-8px) var(--space-16px)',
          ...canvasCardStyle,
          border: IS_CLASSIC ? `1px solid ${CANVAS_CARD_BORDER}` : undefined,
          fontSize: 13,
        }}
      >
        {!ending && (
          <div
            style={{ display: 'flex', flexWrap: IS_CLASSIC ? 'nowrap' : 'wrap', alignItems: 'center', gap: 'var(--space-8px)', flex: '1 1 260px', minWidth: 0 }}
          >
            <label htmlFor={nextId} style={{ whiteSpace: 'nowrap', color: IS_CLASSIC ? 'var(--app-text-secondary)' : 'var(--app-text)', lineHeight: 'var(--text-xs--line-height)' }}>
              После этой страницы
            </label>
            <TransitionSelect
              id={nextId}
              size="small"
              background="gray"
              flex={IS_CLASSIC ? 1 : '1 1 180px'}
              targets={targetOptions(pages, pageIndex)}
              defaultLabel="Следующая по порядку"
              value={page.next}
              onChange={(next) => onChange({ next })}
            />
          </div>
        )}
        {IS_CLASSIC && (
          <AppTooltip disableHoverableContent title="Страница с текстом, которую увидят после отправки ответов. На неё попадают только по переходу: при обычном порядке она пропускается.">
            <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-8px)' }}>
              <Switch
                size="small"
                checked={ending}
                onChange={(checked) =>
                  onChange(checked ? { ending: true, next: undefined } : { ending: undefined })
                }
              />
              Экран завершения
            </label>
          </AppTooltip>
        )}
        {incoming.length > 0 && (
          <div
            style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--space-4px)', flexBasis: '100%' }}
          >
            <span style={{ color: 'var(--app-text-secondary)' }}>Сюда ведут:</span>
            {incoming.map((item, i) => (
              <Tag key={i} style={{ marginInlineEnd: 0, maxWidth: '100%', whiteSpace: 'normal' }}>
                {pageLabel(pages, item.fromPage).split(' — ')[0]}: {item.text}
              </Tag>
            ))}
          </div>
        )}
      </div>
      {ending && (
        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--app-text-secondary)' }}>
          Добавьте сюда «Текст без вопроса»: заголовок и текст заменят стандартное «Спасибо за участие».
        </span>
      )}
      {problems.length > 0 && (
        <Alert
          type="warning"
          showIcon
          message={problems.length === 1 ? 'Переходы: одна проблема' : `Переходы: проблем — ${problems.length}`}
          description={
            <ul style={{ margin: 0, paddingInlineStart: 18 }}>
              {problems.map((problem, i) => (
                <li key={i}>{problem.message}</li>
              ))}
            </ul>
          }
        />
      )}
    </div>
  );
};
