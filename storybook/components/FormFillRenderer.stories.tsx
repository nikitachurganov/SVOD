import { Suspense, useId, useRef, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fireEvent, userEvent, within } from 'storybook/test';
import { figmaDesignsFor } from '../figma';
import { useFormStore } from '@/shared/hooks/useFormStore';
import type { FormPageInstance } from '@/shared/types/form-builder.types';
import { AppButton } from '@/shared/ui/AppButton';
import { FormFillRenderer, type FormFillRendererHandle } from '@/shared/ui/form-fill/FormFillRenderer';
import { FormFillWizardLayout } from '@/shared/ui/form-fill/FormFillWizardLayout';
import { PublicFormConsent } from '@/shared/ui/form-fill/PublicFormConsent';
import { PublicFormInfo } from '@/shared/ui/form-fill/PublicFormInfo';

const pages: FormPageInstance[] = [{
  id: 'delivery', title: 'Доставка',
  fields: [{
    id: 'convenient', type: 'radio', label: 'Удобна ли доставка?', description: 'Оцените последний заказ.', required: true,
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
      'src/shared/formily/components/FormilyFileUpload.tsx',
      'src/shared/ui/form-builder/FormPreviewModal.tsx',
      'src/shared/ui/form-builder/RatingInput.tsx',
      'src/shared/formily/components/FormGroupTitle.tsx',
      'src/shared/formily/components/FormTextBlock.tsx',
      'src/shared/ui/form-fill/FormFillWizardLayout.tsx',
      'src/shared/ui/form-fill/PublicFormInfo.tsx',
      'src/shared/ui/form-fill/PublicFormConsent.tsx',
    ],
  },
  render: () => <RequiredChoiceExample />,
} satisfies Meta;

export default meta;

const visit: FormPageInstance[] = [{
  id: 'visit', title: 'О посещении',
  fields: [
    { id: 'intro', type: 'textBlock', label: 'Перед началом', description: 'Ответьте на несколько вопросов о своём визите.', required: false },
    { id: 'details', type: 'group', label: 'Ваш визит', description: 'Вспомните последнее посещение кофейни.', required: false, children: [
      { id: 'date', type: 'date', label: 'Когда вы были у нас?', description: '', required: false },
      { id: 'time', type: 'time', label: 'Во сколько вы пришли?', description: '', required: false },
      { id: 'guests', type: 'number', label: 'Сколько вас было?', description: 'Включая вас и детей.', required: false },
      { id: 'name', type: 'shortText', label: 'Как к вам обращаться?', description: '', required: false },
      { id: 'order', type: 'shortText', label: '', description: 'Номер заказа указан в чеке.', required: false },
      { id: 'comment', type: 'longText', label: 'Что запомнилось?', description: 'Расскажите о последнем визите.', required: false },
    ] },
    { id: 'again', type: 'yesNo', label: 'Вы придёте снова?', description: '', required: true },
    { id: 'drink', type: 'dropdown', label: 'Что вы заказали?', description: 'Укажите напиток из последнего заказа.', required: false,
      options: [{ id: 'latte', label: 'Латте' }, { id: 'tea', label: 'Чай' }, { id: 'other', label: 'Другое', isOther: true }] },
    { id: 'place', type: 'radio', label: 'Где вы выпили кофе?', description: 'Выберите один вариант.', required: false,
      options: [{ id: 'here', label: 'В кофейне' }, { id: 'away', label: 'Взяли с собой' }] },
    { id: 'reasons', type: 'checkbox', label: 'Что вам понравилось?', description: 'Можно выбрать несколько вариантов.', required: false,
      options: [{ id: 'service', label: 'Обслуживание' }, { id: 'drinks', label: 'Большой выбор сезонных напитков и возможность заменить молоко на растительное' }, { id: 'other', label: 'Другое', isOther: true }] },
    { id: 'place-of-visit', type: 'address_country_city', label: 'Где вы были?', description: 'Укажите страну и город визита.', required: false },
    { id: 'receipt', type: 'file_document', label: 'Чек о покупке', description: 'Прикрепите электронную копию чека.', required: false },
    { id: 'divider', type: 'textBlock', label: '', description: '', required: false, config: { variant: 'divider' } },
    { id: 'score', type: 'rating', label: 'Порекомендуете ли вы нас друзьям?', description: '', required: false,
      config: { ratingVariant: 'nps', leftLabel: 'Точно нет', rightLabel: 'Обязательно', showValue: false } },
  ],
}];

function VisitForm({ pages = visit }: { pages?: FormPageInstance[] }) {
  const ref = useRef<FormFillRendererHandle>(null);
  const store = useFormStore();
  return <div className="h-dvh">
    <Suspense fallback="Загружаем вопросы…">
      <FormFillWizardLayout
        branded
        headerActions={<PublicFormInfo />}
        actions={<AppButton type="primary" onClick={() => void ref.current?.validateFields().catch(() => undefined)}>Проверить ответ</AppButton>}
      >
        <h1 className="public-form-flow__form-title">Впечатления от кофейни</h1>
        <FormFillRenderer ref={ref} pages={pages} pageIndex={0} legacyStore={store} />
      </FormFillWizardLayout>
    </Suspense>
  </div>;
}

async function expectQuestionOrder(title: HTMLElement, description: HTMLElement, control: HTMLElement) {
  await expect(title.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  await expect(description.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
}

export const Respondent: StoryObj<typeof meta> = {
  name: 'Форма респондента',
  parameters: { layout: 'fullscreen', design: figmaDesignsFor('form-formfillrenderer--respondent') },
  render: () => <VisitForm />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('Ваш визит');
    const typography = [
      { element: canvas.getByRole('heading', { name: 'Впечатления от кофейни', level: 1 }), size: '28px', line: '36px', weight: '600' },
      { element: canvas.getByRole('heading', { name: 'Ваш визит' }), size: '24px', line: '32px', weight: '600' },
      { element: canvas.getByRole('heading', { name: 'Перед началом' }), size: '20px', line: '28px', weight: '600' },
      { element: canvas.getByText('Сколько вас было?'), size: '20px', line: '28px', weight: '500' },
      { element: canvas.getByText('Вспомните последнее посещение кофейни.'), size: '16px', line: '24px', weight: '500' },
      { element: canvas.getByText('Ответьте на несколько вопросов о своём визите.'), size: '16px', line: '24px', weight: '400' },
      { element: canvas.getByText('Включая вас и детей.'), size: '14px', line: '20px', weight: '400' },
    ];
    for (const { element, size, line, weight } of typography) {
      const { fontSize, lineHeight, fontWeight } = getComputedStyle(element);
      await expect([fontSize, lineHeight, fontWeight]).toEqual([size, line, weight]);
    }
    await expect(canvas.getAllByRole('separator')).toHaveLength(2);
    await expect(within(canvas.getByRole('banner')).getByRole('button', { name: 'О платформе' })).toBeVisible();
    const number = canvas.getByRole('spinbutton', { name: 'Сколько вас было?' });
    await expectQuestionOrder(
      canvas.getByRole('heading', { name: 'Ваш визит' }),
      canvas.getByText('Вспомните последнее посещение кофейни.'),
      canvas.getByText('Когда вы были у нас?'),
    );
    await expectQuestionOrder(canvas.getByText('Сколько вас было?'), canvas.getByText('Включая вас и детей.'), number);
    await expectQuestionOrder(
      canvas.getByText('Что запомнилось?'),
      canvas.getByText('Расскажите о последнем визите.'),
      canvas.getByRole('textbox', { name: 'Что запомнилось?' }),
    );
    await expectQuestionOrder(
      canvas.getByText('Что вы заказали?'),
      canvas.getByText('Укажите напиток из последнего заказа.'),
      canvas.getByRole('combobox', { name: 'Что вы заказали?' }),
    );
    const country = canvas.getByText('Страна', { exact: true }).parentElement!;
    const city = canvas.getByText('Город', { exact: true }).parentElement!;
    await expect(city.getBoundingClientRect().top - country.getBoundingClientRect().bottom).toBe(8);
    await expectQuestionOrder(
      canvas.getByText('Что вам понравилось?'),
      canvas.getByText('Можно выбрать несколько вариантов.'),
      canvas.getByRole('button', { name: 'Обслуживание' }),
    );
    await expectQuestionOrder(
      canvas.getByText('Чек о покупке'),
      canvas.getByText('Прикрепите электронную копию чека.'),
      canvas.getByRole('button', { name: 'Загрузить документ' }),
    );
    const name = canvas.getByRole('textbox', { name: 'Как к вам обращаться?' });
    await expect(name.previousElementSibling).toHaveClass('app-field-label');
    const orderDescription = canvas.getByText('Номер заказа указан в чеке.');
    await expect(orderDescription.previousElementSibling).toBeNull();
    await expect(getComputedStyle(orderDescription).marginTop).toBe('0px');
    await expect(orderDescription.nextElementSibling).toHaveAttribute('id', 'field-order');
    await userEvent.click(canvas.getByRole('button', { name: 'Увеличить значение' }));
    await expect(number).toHaveValue(1);
    await userEvent.click(canvas.getByRole('button', { name: 'Уменьшить значение' }));
    await expect(number).toHaveValue(0);
    await userEvent.clear(number);
    await userEvent.type(number, '0.5');
    await userEvent.click(canvas.getByRole('button', { name: 'Увеличить значение' }));
    await expect(number).toHaveValue(1.5);
    const rating = within(canvas.getByRole('radiogroup', { name: 'Порекомендуете ли вы нас друзьям?' }));
    const score = rating.getByRole('radio', { name: /^4$/ });
    await expect(score.getBoundingClientRect().height).toBe(44);
    await userEvent.click(score);
    await expect(score).toBeChecked();
    await userEvent.hover(rating.getByRole('radio', { name: /^5$/ }));
    await expect(score).toBeChecked();
    await userEvent.click(canvas.getByRole('radio', { name: 'Да' }));
    await expect(canvas.getByRole('radio', { name: 'Да' })).toBeChecked();
    for (const [label, role] of [['В кофейне', 'radio'], ['Обслуживание', 'checkbox']]) {
      const option = canvas.getByRole('button', { name: label });
      const card = option.closest('.app-choice-field__card')!;
      const before = getComputedStyle(card).backgroundColor;
      await userEvent.click(option);
      await expect(card.querySelector(`[role="${role}"]`)).toHaveAttribute('data-state', 'checked');
      await expect(getComputedStyle(card).backgroundColor).toBe(before);
    }
  },
};

function PrivacyConsentExample() {
  const id = useId();
  const [checked, setChecked] = useState(false);
  const [invalid, setInvalid] = useState(false);
  return (
    <FormFillWizardLayout actions={<AppButton type="primary" onClick={() => setInvalid(!checked)}>
      Отправить ответы
    </AppButton>}>
      <PublicFormConsent id={id} checked={checked} required invalid={invalid} onChange={(next) => {
        setChecked(next);
        if (next) setInvalid(false);
      }} />
    </FormFillWizardLayout>
  );
}

export const PrivacyConsent: StoryObj<typeof meta> = {
  name: 'Согласие на сохранение cookie',
  render: () => <PrivacyConsentExample />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const checkbox = canvas.getByRole('checkbox', { name: /согласен на сохранение/ });
    await expect(checkbox).not.toBeChecked();
    await expect(canvas.getByRole('link')).toHaveAttribute('href', '/legal#privacy');
    await userEvent.click(canvas.getByRole('button', { name: 'Отправить ответы' }));
    await expect(checkbox).toHaveAttribute('aria-invalid', 'true');
    await expect(checkbox).toHaveAccessibleDescription(/Подтвердите согласие/);
    await userEvent.click(canvas.getByText(/Я согласен на сохранение/));
    await expect(checkbox).toBeChecked();
    await expect(canvas.queryByRole('alert')).toBeNull();
  },
};

const sliders: FormPageInstance[] = [{
  id: 'sliders', title: 'Оценка',
  fields: [
    { id: 'rating-slider', type: 'rating', label: 'Как вы оцените сервис?', description: 'Передвиньте ползунок.', required: false,
      config: { ratingVariant: 'slider', min: 0, max: 10, step: 2, defaultValue: 4 } },
    { id: 'rating-slider-disabled', type: 'rating', label: 'Недоступная оценка', description: '', required: false,
      config: { ratingVariant: 'slider', min: 1, max: 5, defaultValue: 3, disabled: true } },
    { id: 'rating-slider-hidden-value', type: 'rating', label: '', description: '', required: false,
      config: { ratingVariant: 'slider', min: 1, max: 5, showValue: false } },
  ],
}];

export const RatingSlider: StoryObj<typeof meta> = {
  name: 'Слайдер оценки',
  parameters: { layout: 'fullscreen', design: figmaDesignsFor('form-formfillrenderer--rating-slider') },
  render: () => <VisitForm pages={sliders} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const slider = await canvas.findByRole('slider', { name: 'Как вы оцените сервис?' });
    const row = slider.parentElement!;
    const value = row.querySelector('.app-rating-slider__value')!;
    await expect(slider).toHaveValue('4');
    await expect(value).toHaveTextContent('4');
    await expect(value.getBoundingClientRect().right).toBeLessThan(slider.getBoundingClientRect().left);
    const description = canvas.getByText('Передвиньте ползунок.');
    const title = canvas.getByText('Как вы оцените сервис?').closest('.app-field-label')!;
    await expect(description.getBoundingClientRect().top - title.getBoundingClientRect().bottom).toBe(4);
    await expect(row.getBoundingClientRect().top - description.getBoundingClientRect().bottom).toBe(12);
    await fireEvent.input(slider, { target: { value: '6' } });
    await expect(slider).toHaveValue('6');
    await expect(value).toHaveTextContent('6');
    await fireEvent.input(slider, { target: { value: '10' } });
    await expect(value).toHaveTextContent('10');
    await fireEvent.input(slider, { target: { value: '0' } });
    await expect(value).toHaveTextContent('0');
    await expect(canvas.getByRole('slider', { name: 'Недоступная оценка' })).toBeDisabled();
    await expect(canvas.getByRole('slider', { name: 'Оценка' }).parentElement!.children).toHaveLength(1);
  },
};

export const RequiredChoice: StoryObj<typeof meta> = {
  name: 'Подсказка при пропуске обязательного вопроса',
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectQuestionOrder(
      await canvas.findByText('Удобна ли доставка?'),
      canvas.getByText('Оцените последний заказ.'),
      canvas.getByRole('button', { name: 'Да' }),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Проверить ответ' }));
    await expect(await canvas.findByText('Выберите вариант ответа')).toBeVisible();
  },
};
