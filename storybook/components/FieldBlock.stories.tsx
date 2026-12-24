import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import type { FormFieldInstance, FormPageInstance } from '@/shared/types/form-builder.types';
import { AppButton } from '@/shared/ui/AppButton';
import { FieldBlock } from '@/shared/ui/form-builder/FieldBlock';
import { SurveyLogicContext } from '@/shared/ui/form-builder/SurveyLogicContext';
import { figmaDesignsFor } from '../figma';

const question: FormFieldInstance = {
  id: 'delivery',
  type: 'yesNo',
  label: 'Вы пользовались доставкой?',
  description: '',
  required: false,
  config: {
    logic: {
      show: [{ conditions: [{ fieldId: 'customer', operator: 'eq', value: 'yes' }] }],
      branches: [{
        target: 'page-2',
        match: 'any',
        conditions: [
          { fieldId: 'delivery', operator: 'eq', value: 'no' },
          { fieldId: 'delivery', operator: 'empty', value: '' },
        ],
      }],
      fallback: 'end',
    },
  },
};

const firstQuestion: FormFieldInstance = {
  id: 'customer', type: 'yesNo', label: 'Вы наш клиент?', description: '', required: true,
};

function QuestionExample({ initial = question }: { initial?: FormFieldInstance }) {
  const [field, setField] = useState<FormFieldInstance | null>(initial);
  const [endings, setEndings] = useState<FormPageInstance[]>([]);
  if (!field) return <AppButton onClick={() => setField(initial)}>Вернуть вопрос</AppButton>;

  const pages: FormPageInstance[] = [
    { id: 'page-1', title: 'Страница 1', fields: initial.id === firstQuestion.id ? [field] : [firstQuestion, field] },
    { id: 'page-2', title: 'Страница 2', fields: [] },
    ...endings,
  ];

  return (
    <SurveyLogicContext.Provider value={{ pages, pageIndex: 0, addEndings: (added) => setEndings([...endings, ...added]) }}>
      <div className="w-full max-w-[760px]">
        <FieldBlock
          field={field}
          dragHandleProps={{}}
          onChange={(changes) => setField({ ...field, ...changes })}
          onDelete={() => setField(null)}
        />
      </div>
    </SurveyLogicContext.Provider>
  );
}

const meta = {
  id: 'form-fieldblock',
  title: 'Form/FieldBlock',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    sourceFiles: [
      'src/shared/ui/form-builder/FieldBlock.tsx',
      'src/shared/ui/form-builder/FieldJumpsEditor.tsx',
      'src/shared/ui/form-builder/ConditionEditor.tsx',
    ],
  },
  render: () => <QuestionExample />,
} satisfies Meta;

export default meta;
export const AnswerTransitions: StoryObj<typeof meta> = {
  name: 'Условия показа вопроса и перехода на страницу',
  parameters: { design: figmaDesignsFor('form-fieldblock--answer-transitions') },
  play: async ({ canvasElement }) => {
    const trigger = within(canvasElement).getByRole('button', { name: 'Условия' });
    await userEvent.hover(trigger);
    const tip = await within(canvasElement.ownerDocument.body).findByRole('tooltip', { name: 'Условия' });
    await expect(getComputedStyle(tip).pointerEvents).toBe('none');
    await userEvent.unhover(trigger);
  },
};
export const FirstQuestion: StoryObj<typeof meta> = {
  name: 'Логический переход · добавление перехода для первого вопроса',
  parameters: { design: figmaDesignsFor('form-fieldblock--first-question') },
  render: () => <QuestionExample initial={firstQuestion} />,
};

export const DropdownOptions: StoryObj<typeof meta> = {
  name: 'Редактирование вариантов выпадающего списка',
  render: () => <QuestionExample initial={{
    ...firstQuestion,
    type: 'dropdown',
    label: 'Как вам удобнее получить заказ?',
    options: [{ id: 'delivery', label: 'Доставка' }, { id: 'pickup', label: 'Самовывоз' }],
  }} />,
};

export const IncompleteTransition: StoryObj<typeof meta> = {
  name: 'Логический переход · пустые поля ответа и страницы',
  parameters: { design: figmaDesignsFor('form-fieldblock--incomplete-transition') },
  render: () => <QuestionExample initial={{
    ...firstQuestion,
    config: {
      logic: {
        show: [],
        branches: [{
          target: '',
          conditions: [{ fieldId: firstQuestion.id, operator: 'eq', value: '' }],
        }],
      },
    },
  }} />,
};

export const DuplicateTransitions: StoryObj<typeof meta> = {
  name: 'Исправление одинаковых условий перехода',
  render: () => <QuestionExample initial={{
    ...firstQuestion,
    config: {
      logic: {
        show: [],
        branches: ['page-2', 'end'].map((target) => ({
          target, conditions: [{ fieldId: firstQuestion.id, operator: 'eq', value: 'yes' }],
        })),
      },
    },
  }} />,
};

export const CombinedConditions: StoryObj<typeof meta> = {
  name: 'Логический переход · вкладки «и / или» и сворачивание условий',
  render: () => <QuestionExample initial={{
    ...firstQuestion,
    config: {
      logic: {
        show: [],
        branches: [{
          target: 'page-2',
          match: 'any',
          conditions: [
            { fieldId: firstQuestion.id, operator: 'eq', value: 'yes' },
            { fieldId: firstQuestion.id, operator: 'eq', value: '' },
          ],
        }],
      },
    },
  }} />,
};
