import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { ContentBlock, ContentBlockBody, ContentBlockHeader } from '@/components/ui/content-block';
import { Button } from '@/components/ui/button';
import { SurveyAiTitle } from '@/shared/ui/survey/SurveyAiTitle';
import { IconButton } from '@/components/ui/icon-button';
import { AiButton } from '@/shared/ui/AiButton';
import { Eye, X } from 'lucide-react';
import { ResponseCard } from '@/shared/ui/survey/ResponseCard';
import { Tag } from '@/components/ui/tag';
import { AiFormBuilderPanel } from '@/shared/ui/form-builder/AiFormBuilderPanel';
import { SurveyBuilderHeader } from '@/shared/ui/form-builder/SurveyBuilderHeader';
import '@/research-platform.css';
import { OrganizationContext } from '@/shared/context/organization.context';
import { organization } from '../fixtures';
import { done, noop } from '../callbacks';
import { figmaDesignsFor } from '../figma';

const meta = {
  title: 'Layout/ContentBlock',
  id: 'layout-contentblock',
  component: ContentBlock,
  tags: ['autodocs'],
  parameters: { sourceFiles: ['src/components/ui/content-block.tsx', 'src/shared/ui/survey/SurveyAiTitle.tsx', 'src/shared/ui/survey/ResponseCard.tsx'] },
} satisfies Meta<typeof ContentBlock>;

export default meta;

function BuilderLayout({ tabs }: { tabs: boolean }) {
  const [title, setTitle] = useState('');
  return (
    <ContentBlock className="research-workspace form-editor-layout w-full max-w-[1146px]">
      <ContentBlockHeader className="survey-page__header px-0 pb-0">
        <SurveyBuilderHeader mode="create" title={title} onTitleChange={setTitle}
          titleLabel="Название опроса" backLabel="Назад" compact={false} onBack={noop}
          onPreview={noop} aiAction={<AiButton size="small">Спросить ИИ</AiButton>} onSave={noop} />
        {tabs && (
          <div className="survey-page__container">
            <div className="survey-page__tabs-row">
              <div className="sk-tabs flex w-full items-center overflow-hidden border-b border-border" aria-hidden="true">
                {[1, 2, 3].map((id) => <div key={id} className="h-8 w-28 bg-fill-hover" />)}
              </div>
            </div>
          </div>
        )}
      </ContentBlockHeader>
      <div className="form-editor__body flex" aria-hidden="true">
        <div className="h-[239px] w-[220px] shrink-0 bg-card max-md:hidden" />
        <div className="h-[239px] flex-1 bg-secondary" />
      </div>
    </ContentBlock>
  );
}

export const WithTabs: StoryObj<typeof meta> = {
  name: 'Конструктор с вкладками',
  parameters: { design: figmaDesignsFor('layout-contentblock--with-tabs') },
  render: () => <BuilderLayout tabs />,
};

export const WithoutTabs: StoryObj<typeof meta> = {
  name: 'Конструктор без вкладок',
  parameters: { design: figmaDesignsFor('layout-contentblock--without-tabs') },
  render: () => <BuilderLayout tabs={false} />,
};

export const Default: StoryObj<typeof meta> = {
  name: 'ContentBlock',
  parameters: { design: figmaDesignsFor('layout-contentblock--default') },
  render: () => (
    <div className="sv-ui grid gap-3 bg-[var(--app-bg)] p-4 md:grid-cols-[1fr_340px]">
      {['Ответы', 'ИИ-помощник'].map((title, index) => (
        <ContentBlock key={title} as={index ? 'aside' : 'div'} className="h-56">
          <ContentBlockHeader className="flex items-center justify-between gap-2">
            <strong>{index ? <SurveyAiTitle /> : title}</strong>
            {index ? <IconButton variant="outline" size="sm" aria-label="Закрыть ИИ-помощника"><X /></IconButton>
              : <Button size="sm" variant="outline">Скачать CSV</Button>}
          </ContentBlockHeader>
          <ContentBlockBody>{index ? 'Что вы хотите узнать?' : (
            <ResponseCard response={{ id: 'example', number: 1, submitted_at: '2026-12-14T01:13:00', duration_seconds: 6,
              quality_flags: null, quality_status: 'ok', answers: {}, preview: [] }} selected={false} onOpen={() => {}} />
          )}</ContentBlockBody>
        </ContentBlock>
      ))}
    </div>
  ),
};

export const Editor: StoryObj<typeof meta> = {
  name: 'Редактор с ИИ-помощником',
  decorators: [(Story) => (
    <OrganizationContext.Provider value={{
      activeOrganization: organization, organizations: [organization], canEdit: true, isLoading: false,
      setActiveOrganizationId: noop, refreshOrganizations: done, createOrganization: async () => organization,
    }}>
      <Story />
    </OrganizationContext.Provider>
  )],
  parameters: {
    design: figmaDesignsFor('layout-contentblock--editor'),
    sourceFiles: ['src/components/ui/content-block.tsx', 'src/shared/ui/form-builder/AiFormBuilderPanel.tsx'],
  },
  render: function EditorDemo() {
    const [draft, setDraft] = useState('');
    return (
    <div className="sv-ui grid gap-3 bg-[var(--app-bg)] p-4 lg:grid-cols-[1fr_340px]">
      <ContentBlock>
        <ContentBlockHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" className="mr-auto">Вернуться к опросу</Button>
            <IconButton variant="outline" size="sm" aria-label="Предпросмотр"><Eye /></IconButton>
            <AiButton size="small" aria-pressed>Скрыть ИИ</AiButton>
            <Button size="sm">Сохранить</Button>
          </div>
          <div className="mt-3 flex items-center gap-3 text-xl">
            Опрос об удобстве сайта <Tag tone="success">Открыт</Tag>
          </div>
        </ContentBlockHeader>
      </ContentBlock>
      <div className="h-[640px]">
        <AiFormBuilderPanel
          mode="survey" width="100%" formTitle="Опрос об удобстве сайта"
          pages={[]} entries={[]} draft={draft}
          methodology={{ meta: null, summary: {
            category_id: null, category_name: null, goals: [], methodologies: [], warnings: [], standards_note: '',
          } }}
          onEntriesChange={noop} onDraftChange={setDraft} onApply={noop} onRestore={noop} onClose={noop}
        />
      </div>
    </div>
    );
  },
};
