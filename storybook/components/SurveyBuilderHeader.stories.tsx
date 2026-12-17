import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { ContentBlock, ContentBlockBody, ContentBlockHeader } from '@/components/ui/content-block';
import { SurveyTabSkeleton } from '@/shared/ui/skeletons/PageSkeletons';
import { AppTabs } from '@/shared/ui/AppTabs';
import { useMediaQuery } from '@/shared/hooks/useMediaQuery';
import { AiButton } from '@/shared/ui/AiButton';
import { SurveyBuilderHeader, type SurveyBuilderHeaderProps } from '@/shared/ui/form-builder/SurveyBuilderHeader';
import { SurveyStatusTag } from '@/shared/ui/survey/ResearchNavigation';
import '@/research-platform.css';
import { figmaDesignsFor } from '../figma';

type Args = {
  mode: SurveyBuilderHeaderProps['mode'];
  canEdit: boolean;
  diagnostic?: boolean;
  loading?: boolean;
  title: string;
  onBack: () => void;
  onPreview: () => void;
  onShare: () => void;
};

function Example({ mode: initialMode, title: initialTitle, canEdit, loading, diagnostic, onBack, onPreview, onShare }: Args) {
  const [mode, setMode] = useState(initialMode);
  const [saved, setSaved] = useState(initialTitle);
  const [title, setTitle] = useState(saved);
  const [error, setError] = useState('');
  const [aiOpen, setAiOpen] = useState(false);
  const compact = useMediaQuery('(max-width: 767px)');
  const narrow = useMediaQuery('(max-width: 1055px)');
  const mobile = mode === 'read' ? compact : narrow;
  const aiLabel = aiOpen ? 'Скрыть ИИ' : 'Спросить ИИ';
  const common = {
    title, compact, onPreview, onBack,
    badge: mode !== 'create' && <SurveyStatusTag survey={{ status: 'draft' }} className="survey-page__status" />,
    aiAction: (mode !== 'read' || canEdit) && (
      <AiButton size="small" disabled={loading || diagnostic} aria-label={aiLabel} aria-pressed={aiOpen} onClick={() => setAiOpen(!aiOpen)}>
        {mobile ? null : aiLabel}
      </AiButton>
    ),
  };
  return (
    <ContentBlock className={`research-workspace ${mode === 'read' ? '' : 'form-editor-layout'}`}>
      <ContentBlockHeader className="survey-page__header px-0 pb-0">
        {mode === 'read' ? (
          <SurveyBuilderHeader {...common} mode="read" loading={loading} backLabel="Вернуться к тестам"
            onShare={onShare} onEdit={canEdit ? () => setMode('edit') : undefined} />
        ) : (
          <SurveyBuilderHeader {...common} mode={mode}
            backLabel={mode === 'create' ? 'Назад' : 'Вернуться к опросу'}
            titleLabel="Название опроса" titleError={error}
            onTitleChange={(next) => { setTitle(next); setError(''); }}
            saveDisabled={diagnostic}
            saveStatus={!diagnostic && mode === 'edit' && !mobile ? title === saved ? 'Сохранено' : 'Не сохранено' : undefined}
            onSave={() => {
              if (!title.trim()) return setError('Введите название опроса');
              setSaved(title);
              setMode('read');
            }}
          />
        )}
        {mode !== 'create' && (
          <div className="survey-page__container">
            <div className="survey-page__tabs-row">
              <AppTabs variant="line" className="survey-page__section-tabs" activeKey="form"
                items={[
                  { key: 'overview', label: 'Сводка' },
                  { key: 'form', label: 'Вопросы' },
                  { key: 'responses', label: 'Ответы (0)' },
                  { key: 'analytics', label: 'Аналитика' },
                  { key: 'publication', label: 'Настройки' },
                ]} />
            </div>
          </div>
        )}
      </ContentBlockHeader>
      {loading && (
        <ContentBlockBody aria-busy className="survey-page__body px-0">
          <div className="survey-page__container"><SurveyTabSkeleton view="form" /></div>
        </ContentBlockBody>
      )}
    </ContentBlock>
  );
}

const meta = {
  title: 'Layout/SurveyBuilderHeader',
  id: 'layout-surveybuilderheader',
  tags: ['autodocs'],
  args: { mode: 'create', title: 'Опыт покупки в интернет-магазине', canEdit: true, onBack: fn(), onPreview: fn(), onShare: fn() },
  argTypes: {
    mode: { name: 'Режим', control: 'select', options: ['create', 'read', 'edit'] },
    canEdit: { name: 'Можно редактировать при просмотре' },
  },
  parameters: {
    sourceFiles: ['src/shared/ui/form-builder/SurveyBuilderHeader.tsx'],
    docs: { description: { component: 'Шапка конструктора опросов. Введите название и сохраните его, чтобы перейти к чтению. Доступ к редактированию и ИИ зависит от прав. Данные примера хранятся только в Storybook.' } },
  },
  render: (args) => <Example key={args.mode + args.title} {...args} />,
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<typeof meta>;

async function checkTitleField(input: HTMLElement) {
  await userEvent.hover(input);
  await expect(input).toHaveStyle({ backgroundColor: 'rgba(0, 0, 0, 0)', boxShadow: 'none' });
  await userEvent.click(input);
  await expect(input).toHaveFocus();
  await expect(input).toHaveStyle({ backgroundColor: 'rgba(0, 0, 0, 0)', boxShadow: 'none' });
  await userEvent.keyboard('{Enter}');
  await expect(input).not.toHaveFocus();
  await userEvent.unhover(input);
}

export const Create: Story = {
  name: 'Создание',
  args: { title: '' },
  parameters: { design: figmaDesignsFor('layout-surveybuilderheader--create') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('textbox')).toHaveValue('');
    await checkTitleField(canvas.getByRole('textbox'));
    await expect(canvas.queryByRole('button', { name: 'Поделиться' })).toBeNull();
  },
};

export const Read: Story = {
  name: 'Чтение',
  args: { mode: 'read' },
  parameters: { design: figmaDesignsFor('layout-surveybuilderheader--read') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading')).toBeVisible();
    await expect(canvas.queryByRole('textbox')).toBeNull();
  },
};

export const ReturningFromEditor: Story = {
  name: 'Чтение · загрузка после редактирования',
  args: { mode: 'read', loading: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading')).toBeVisible();
    await expect(canvas.getByRole('tab', { name: 'Вопросы' })).toHaveAttribute('aria-selected', 'true');
    await expect(canvas.getByRole('button', { name: 'Редактировать' })).toBeDisabled();
  },
};

export const Edit: Story = {
  name: 'Редактирование',
  args: { mode: 'edit' },
  parameters: { design: figmaDesignsFor('layout-surveybuilderheader--edit') },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('textbox');
    await checkTitleField(input);
    await userEvent.type(input, '!');
    await userEvent.keyboard('{Backspace}{Enter}');
    await expect(input).toHaveValue('Опыт покупки в интернет-магазине');
  },
};

export const Diagnostic: Story = {
  name: 'Диагностический доступ',
  args: { mode: 'edit', diagnostic: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Сохранить' })).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Предпросмотр' })).toBeEnabled();
  },
};

export const ShortTitle: Story = {
  name: 'Редактирование · короткое название',
  args: { mode: 'edit', title: 'NPS' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const badge = canvas.getByText('Черновик');
    const save = canvas.getByRole('button', { name: 'Сохранить' });
    await expect(badge.getBoundingClientRect().right).toBeCloseTo(save.getBoundingClientRect().right, 0);
  },
};
