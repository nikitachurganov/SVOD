import { Suspense, useRef } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { useFormStore } from '@/shared/hooks/useFormStore';
import type { FormPageInstance } from '@/shared/types/form-builder.types';
import { AppButton } from '@/shared/ui/AppButton';
import { FormFillRenderer, type FormFillRendererHandle } from '@/shared/ui/form-fill/FormFillRenderer';

const pages: FormPageInstance[] = [{
  id: 'delivery', title: 'Доставка',
  fields: [{
    id: 'convenient', type: 'radio', label: 'Удобна ли доставка?', description: '', required: true,
    options: [{ id: 'yes', label: 'Да' }, { id: 'no', label: 'Нет' }],
  }],
}];

function RequiredChoiceExample() {
  const ref = useRef<FormFillRendererHandle>(null);
  const store = useFormStore();
  return (
    <Suspense fallback="Загружаем вопросы…">
      <FormFillRenderer ref={ref} pages={pages} pageIndex={0} legacyStore={store} />
      <AppButton onClick={() => void ref.current?.validateFields().catch(() => undefined)}>
        Проверить ответ
      </AppButton>
    </Suspense>
  );
}

const meta = {
  id: 'form-formfillrenderer',
  title: 'Form/FormFillRenderer',
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    sourceFiles: [
      'src/shared/ui/form-fill/FormFillRenderer.tsx',
      'src/shared/formily/FormilyFormRenderer.tsx',
      'src/shared/formily/components/FormilyChoiceInputs.tsx',
      'src/shared/formily/components/Fields.tsx',
      'src/shared/ui/form-builder/RatingInput.tsx',
      'src/shared/formily/components/FormGroupTitle.tsx',
      'src/shared/formily/components/FormTextBlock.tsx',
    ],
  },
  render: () => <RequiredChoiceExample />,
} satisfies Meta;

export default meta;

const visit: FormPageInstance[] = [{
  id: 'visit', title: 'О посещении',
  fields: [
    { id: 'details', type: 'group', label: 'Ваш визит', description: 'Вспомните последнее посещение кофейни.', required: false, children: [
      { id: 'date', type: 'date', label: 'Когда вы были у нас?', description: '', required: false },
      { id: 'time', type: 'time', label: 'Во сколько вы пришли?', description: '', required: false },
      { id: 'guests', type: 'number', label: 'Сколько вас было?', description: 'Включая вас и детей.', required: false },
    ] },
    { id: 'again', type: 'yesNo', label: 'Вы придёте снова?', description: '', required: true },
    { id: 'drink', type: 'dropdown', label: 'Что вы заказали?', description: '', required: false,
      options: [{ id: 'latte', label: 'Латте' }, { id: 'tea', label: 'Чай' }] },
    { id: 'divider', type: 'textBlock', label: '', description: '', required: false, config: { variant: 'divider' } },
    { id: 'score', type: 'rating', label: 'Порекомендуете ли вы нас друзьям?', description: '', required: false,
      config: { ratingVariant: 'nps', leftLabel: 'Точно нет', rightLabel: 'Обязательно', showValue: false } },
  ],
}];

function VisitForm() {
  const store = useFormStore();
  return <div className="mx-auto max-w-[672px]">
    <Suspense fallback="Загружаем вопросы…">
      <FormFillRenderer pages={visit} pageIndex={0} legacyStore={store} />
    </Suspense>
  </div>;
}

export const Respondent: StoryObj<typeof meta> = {
  name: 'Группа, разделитель и шкала',
  render: () => <VisitForm />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('Ваш визит');
    await expect(canvas.getAllByRole('separator')).toHaveLength(2);
    await userEvent.click(canvas.getByRole('radio', { name: 'Да' }));
    await expect(canvas.getByRole('radio', { name: 'Да' })).toBeChecked();
  },
};

export const RequiredChoice: StoryObj<typeof meta> = {
  name: 'Подсказка при пропуске обязательного вопроса',
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Проверить ответ' }));
    await expect(await canvas.findByText('Выберите вариант ответа')).toBeVisible();
  },
};
