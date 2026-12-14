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
import { noop } from '../callbacks';

const meta = {
  title: 'Layout/ContentBlock',
  id: 'layout-contentblock',
  component: ContentBlock,
  tags: ['autodocs'],
  parameters: { sourceFiles: ['src/components/ui/content-block.tsx', 'src/shared/ui/survey/SurveyAiTitle.tsx', 'src/shared/ui/survey/ResponseCard.tsx'] },
} satisfies Meta<typeof ContentBlock>;

export default meta;
export const Default: StoryObj<typeof meta> = {
  name: 'ContentBlock',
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
  parameters: { sourceFiles: ['src/components/ui/content-block.tsx', 'src/shared/ui/form-builder/AiFormBuilderPanel.tsx'] },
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
