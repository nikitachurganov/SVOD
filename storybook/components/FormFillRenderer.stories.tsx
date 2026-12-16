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
    ],
  },
  render: () => <RequiredChoiceExample />,
} satisfies Meta;

export default meta;

export const RequiredChoice: StoryObj<typeof meta> = {
  name: 'Подсказка при пропуске обязательного вопроса',
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('button', { name: 'Проверить ответ' }));
    await expect(await canvas.findByText('Выберите вариант ответа')).toBeVisible();
  },
};
