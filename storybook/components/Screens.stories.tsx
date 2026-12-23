import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import '@/research-platform.css';
import { DeviceSettings, ScreenWorkspace, TemplateGrid } from '@/screens/StudyPage';
import { ScreenBuilder } from '@/screens/Builder';
import { ScreenReport, type Report } from '@/screens/Results';
import { Preview } from '@/screens/Player';
import { template, type Study } from '@/screens/model';

const meta = {
  title: 'Layout/Screens',
  id: 'layout-screens',
  tags: ['autodocs'],
  parameters: { sourceFiles: ['screens/StudyPage', 'screens/Player', 'screens/Builder', 'screens/Results'] },
  decorators: [
    (Story, context) =>
      [
        'layout-screens--builder',
        'layout-screens--blank-builder',
        'layout-screens--timer',
        'layout-screens--inline-questions',
      ].includes(context.id) ? (
        <div style={{ height: '90vh' }}>
          <Story />
        </div>
      ) : (
        <div className="sv-ui sc">
          <div className="sc-wrap sc-stack">
            <Story />
          </div>
        </div>
      ),
  ],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;
const url =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="1200"><rect width="400" height="1200" fill="#efe9e1"/><rect x="22" y="52" width="356" height="400" rx="26" fill="#23403a"/><text x="50" y="135" font-size="32" fill="#fff">Попробуйте 14 дней</text><rect x="46" y="224" width="300" height="60" rx="16" fill="#ebfb91"/><text x="118" y="262" font-size="20">Начать бесплатно</text><text x="30" y="580" font-size="24">Тарифы</text></svg>',
  );
const draft = template('click');
const step = draft.steps[0];
if (step.type === 'material') step.assets = { mobile: 'asset', desktop: 'asset' };
const study: Study = {
  draft,
  id: 'fixture',
  token: 'example',
  organization: 'demo',
  status: 'draft',
  project: 'Запуск тарифа',
  revision: 1,
  assets: { asset: { url, width: 400, height: 1200 } },
  versions: [],
  stoppedAt: null,
};
function EditExample({ blank = false }: { blank?: boolean }) {
  const [data, set] = useState(() => (blank ? { ...study, draft: template('blank'), assets: {} } : study));
  const [saved, save] = useState(data);
  const [busy, upload] = useState(false);
  const [tab, go] = useState('edit');
  return (
    <ScreenWorkspace
      study={data}
      tab={tab}
      go={go}
      back={() => {}}
      busy={busy}
      dirty={saved !== data}
      canEdit
      save={() => save(data)}
      onChange={set}
    >
      {tab === 'edit' && <ScreenBuilder study={data} busy={busy} onChange={set} upload={upload} />}
      {tab === 'publication' && (
        <DeviceSettings draft={data.draft} disabled={busy} onChange={(draft) => set({ ...data, draft })} />
      )}
      {tab === 'results' && (
        <ScreenReport id="fixture" data={report} version={1} canEdit={false} refresh={() => {}} />
      )}
    </ScreenWorkspace>
  );
}
const report: Report = {
  snapshot: draft,
  summary: null,
  urls: { asset: url },
  runs: [
    {
      id: 'one',
      device: 'mobile',
      state: 'completed',
      started_at: '2026-12-21T11:04:00Z',
      answers: [],
      views: [
        {
          step_id: step.id,
          asset_id: 'asset',
          taps: [{ x: 0.43, y: 0.21, elapsedMs: 2400, id: 'p' }],
          outcome: 'click',
          duration_ms: 2400,
          visible_marks: [25, 50],
          max_depth: 0.52,
        },
      ],
    },
  ],
};

export const Templates: Story = {
  name: 'Выбор сценария',
  render: () => (
    <>
      <h1>Экраны</h1>
      <p>Выберите готовый сценарий или соберите свой. Все шаги можно изменить перед публикацией.</p>
      <TemplateGrid busy={false} select={() => {}} />
    </>
  ),
};
export const BlankBuilder: Story = {
  name: 'Страницы теста с нуля',
  parameters: {
    docs: {
      description: {
        story:
          'Кнопка «+» добавляет страницу изображения или вопросов в конец теста. Порядок можно изменить на вкладках или в настройках страниц. Приветствие редактируется как текстовый блок опроса. Предпросмотр открывается кнопкой в шапке. Доступные устройства выбираются в разделе «Публикация».',
      },
    },
  },
  render: () => <EditExample blank />,
};
export const Builder: Story = { name: 'Конструктор первого клика', render: () => <EditExample /> };
export const Timer: Story = {
  name: 'Время показа изображения',
  parameters: {
    docs: { description: { story: 'Теги на карточке объясняют настройки при наведении и при фокусе с клавиатуры.' } },
  },
  render: () => <EditExample blank />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Страница 2' }));
    await expect(canvas.getByText('Изображения не загружены')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Настроить' }));
    const settings = within(await within(canvasElement.ownerDocument.body).findByRole('dialog', { name: 'Настройки материала' }));
    await userEvent.click(settings.getByRole('button', { name: 'По таймеру' }));
    const slider = settings.getByRole('slider');
    await expect(slider).toHaveAttribute('aria-valuenow', '5');
    slider.scrollIntoView({ block: 'center' });
  },
};
export const InlineQuestions: Story = {
  name: 'Несколько вопросов под изображением',
  parameters: {
    docs: { description: { story: 'Перетащите вопрос из панели к пунктирному месту вставки. Меняйте порядок блоков за ручку вверху карточки.' } },
  },
  render: () => <EditExample />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Страница 2' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Настроить' }));
    const settings = within(await within(canvasElement.ownerDocument.body).findByRole('dialog', { name: 'Настройки материала' }));
    await userEvent.click(settings.getByRole('button', { name: 'В своём темпе' }));
    await userEvent.click(settings.getByRole('button', { name: 'Закрыть настройки материала' }));
    for (const [type, text] of [
      ['Короткий ответ', 'Какой тариф вы выбрали бы?'],
      ['Развёрнутый ответ', 'Почему?'],
    ]) {
      await userEvent.click(canvas.getByRole('button', { name: type }));
      const field = canvas.getAllByLabelText('Текст вопроса').at(-1)!;
      await userEvent.type(field, text);
    }
    await expect(canvas.getAllByLabelText('Текст вопроса')).toHaveLength(2);
    const firstQuestion = canvas.getAllByRole('region', { name: 'Вопрос' })[0];
    await userEvent.click(within(firstQuestion).getByRole('button', { name: 'Переместить вверх' }));
    await expect(canvas.getAllByLabelText('Текст вопроса')[0]).toHaveValue('Какой тариф вы выбрали бы?');
    firstQuestion.scrollIntoView({ block: 'start' });
  },
};
export const Phone: Story = {
  name: 'Приветствие на смартфоне',
  render: () => (
    <div className="sc-preview mobile">
      <Preview study={study} device="mobile" />
    </div>
  ),
};
export const Map: Story = {
  name: 'Карта первых кликов',
  render: () => <ScreenReport id="fixture" data={report} version={1} canEdit={false} refresh={() => {}} />,
};
export const Empty: Story = {
  name: 'Нет прохождений',
  render: () => (
    <ScreenReport
      id="fixture"
      data={{ ...report, runs: [] }}
      version={1}
      canEdit={false}
      refresh={() => {}}
    />
  ),
};
export const Summary: Story = {
  name: 'Выводы по малой выборке',
  render: () => (
    <ScreenReport
      id="fixture"
      data={{
        ...report,
        summary: {
          count: 1,
          total: 1,
          sourceIds: ['a'],
          quotes: [],
          stale: true,
          observations: ['Участник выбрал кнопку на первом экране.'],
          hypotheses: ['Проверить понятность условий тарифа.'],
        },
      }}
      version={1}
      canEdit={false}
      refresh={() => {}}
    />
  ),
};
export const Error: Story = {
  name: 'Отказ загрузки',
  render: () => (
    <div role="alert" className="sc-error">
      Не удалось открыть изображение. Проверьте соединение и повторите загрузку.
    </div>
  ),
};
