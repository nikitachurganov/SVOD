import { useMemo, useState } from 'react';
import { Card, Empty } from 'antd';
import { List } from 'lucide-react';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover';
import { AppModal as Modal } from '@/shared/ui/AppModal';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { EditOutlined, EyeOutlined } from '../materialIcons';

import type { SurveyDetail } from '../../api/surveys.api';
import type { CreateFormFieldPayload } from '../../api/forms.api';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { SurveyMethodologyTags } from './SurveyMethodologyTags';
import { answerKindLabel } from './surveyFormat';

const pluralizeQuestions = (n: number): string => {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} вопрос`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} вопроса`;
  return `${n} вопросов`;
};

const optionLabel = (option: NonNullable<CreateFormFieldPayload['options']>[number]): string =>
  typeof option === 'string' ? option : option.label;

const QuestionOptions = ({ field }: { field: CreateFormFieldPayload }) => {
  if (field.type !== 'dropdown' && field.type !== 'radio' && field.type !== 'checkbox') return null;
  const options = (field.options ?? []).map(optionLabel);
  if (options.length === 0) return null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="text"
          size="small"
          className="text-muted-foreground"
          icon={<List className="size-4" aria-hidden="true" />}
          title="Варианты ответа"
          aria-label={`Варианты ответа на вопрос «${field.label}»`}
        />
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Варианты ответа" className="max-h-(--radix-popover-content-available-height) max-w-[calc(100vw-24px)] overflow-y-auto bg-popover p-3">
        <PopoverTitle>Варианты ответа ({options.length})</PopoverTitle>
        <ol className="survey-options-list list-decimal" tabIndex={0} aria-label="Список вариантов ответа">
          {options.map((option, index) => (
            <li key={index}>{option}</li>
          ))}
        </ol>
      </PopoverContent>
    </Popover>
  );
};

type OutlineItem =
  | { kind: 'question'; field: CreateFormFieldPayload; number: number }
  | { kind: 'text'; field: CreateFormFieldPayload }
  | { kind: 'group'; field: CreateFormFieldPayload; children: OutlineItem[] };

/**
 * Questions are numbered through the whole form, as the respondent counts them. A group is a heading,
 * not a question, and «Текст без вопроса» is content: neither takes a number.
 */
const buildOutline = (fields: CreateFormFieldPayload[], counter: { n: number }): OutlineItem[] =>
  fields.map((field) => {
    if (field.children?.length) {
      return { kind: 'group', field, children: buildOutline(field.children, counter) };
    }
    if (field.type === 'textBlock') return { kind: 'text', field };
    counter.n += 1;
    return { kind: 'question', field, number: counter.n };
  });

const countQuestions = (items: OutlineItem[]): number =>
  items.reduce(
    (sum, item) =>
      sum + (item.kind === 'question' ? 1 : item.kind === 'group' ? countQuestions(item.children) : 0),
    0,
  );

const OutlineRows = ({ items }: { items: OutlineItem[] }) => (
  <>
    {items.map((item, index) => {
      const key = item.field.id ?? index;
      if (item.kind === 'group') {
        return (
          <li key={key} className="survey-form-outline__group">
            <div className="survey-form-outline__group-title">{item.field.label}</div>
            <ol className="survey-form-outline__sublist">
              <OutlineRows items={item.children} />
            </ol>
          </li>
        );
      }
      if (item.kind === 'text') {
        return (
          <li key={key} className="survey-form-outline__row survey-form-outline__row--text">
            <span className="survey-form-outline__num" aria-hidden="true" />
            <div className="min-w-0">
              <span className="survey-form-outline__label">{item.field.label || 'Текст без вопроса'}</span>
              <span className="block text-xs leading-5 text-muted-foreground">Текст</span>
            </div>
          </li>
        );
      }
      return (
        <li key={key} className="survey-form-outline__row">
          <span className="survey-form-outline__num">{item.number}</span>
          <div className="min-w-0">
            <span className="survey-form-outline__label">{item.field.label}</span>
            <span className="block text-xs leading-5 text-muted-foreground">{answerKindLabel(item.field.type, item.field.config)}</span>
          </div>
          <QuestionOptions field={item.field} />
        </li>
      );
    })}
  </>
);

interface SurveyFormTabProps {
  survey: SurveyDetail;
  onEdit: () => void;
  /** A reader sees the questions but cannot change them */
  readOnly?: boolean;
  onPreview: () => void;
  onOpenReport?: () => void;
  /** The page header already has «Предпросмотр» and «Редактировать» and shows the warning about answers itself */
  actionsInHeader?: boolean;
}

/** What the respondent is asked: the questions of the form, plus the way to change or preview them */
export const SurveyFormTab = ({ survey, onEdit, readOnly = false, onPreview, onOpenReport, actionsInHeader = false }: SurveyFormTabProps) => {
  const [warningOpen, setWarningOpen] = useState(false);
  const isMobile = useMediaQuery('(max-width: 767px)');
  const archived = survey.status === 'archived';
  const hasQuestions = survey.questions_count > 0 && survey.pages.some((page) => page.fields.length > 0);
  const hasResponses = survey.responses_count > 0;

  const outline = useMemo(() => {
    const counter = { n: 0 };
    return survey.pages.map((page) => ({ page, items: buildOutline(page.fields, counter) }));
  }, [survey.pages]);

  // The limits on editing a form that already has answers are explained when the researcher
  // is about to edit it, not as a permanent banner above the questions
  const startEditing = () => (hasResponses && !actionsInHeader ? setWarningOpen(true) : onEdit());

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <Card styles={{ body: { padding: isMobile ? '16px' : '20px 24px' } }}>
        {/* In the new design the page header names the survey and holds the actions, so the form goes without its own title row */}
        {!actionsInHeader && <div style={{ display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: 18 }}>Форма опроса</h2>
            <span style={{ color: 'var(--app-text-secondary)' }}>{pluralizeQuestions(survey.questions_count)}</span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {hasQuestions && (
              <Button icon={<EyeOutlined />} onClick={onPreview}>
                Предпросмотр
              </Button>
            )}
            {!readOnly && (
              <Button type="primary" icon={<EditOutlined />} onClick={startEditing} disabled={archived}>
                Редактировать
              </Button>
            )}
          </div>
        </div>}

        {hasQuestions ? (
          <div className="survey-form-outline">
            {outline.map(({ page, items }, pageIndex) =>
              items.length === 0 ? null : (
                <section key={page.id ?? pageIndex} className="survey-form-outline__page">
                  {outline.length > 1 && (
                    <header className="survey-form-outline__page-head">
                      <span className="survey-form-outline__page-title">
                        {page.title || `Страница ${pageIndex + 1}`}
                      </span>
                      <span className="survey-form-outline__page-count">
                        {pluralizeQuestions(countQuestions(items))}
                      </span>
                    </header>
                  )}
                  <ol className="survey-form-outline__list">
                    <OutlineRows items={items} />
                  </ol>
                </section>
              ),
            )}
          </div>
        ) : (
          <Empty
            style={{ margin: '24px 0 8px' }}
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="В опросе пока нет вопросов. Добавьте их в редакторе — тогда форму можно будет посмотреть глазами респондента."
          >
            {!archived && !readOnly && (
              <Button type="primary" icon={<EditOutlined />} onClick={startEditing}>
                Добавить вопросы
              </Button>
            )}
          </Empty>
        )}
      </Card>

      {onOpenReport && <SurveyMethodologyTags survey={survey} onOpenReport={onOpenReport} />}

      <Modal
        open={warningOpen}
        title="По опросу уже есть ответы"
        okText="Открыть редактор"
        cancelText="Отмена"
        onCancel={() => setWarningOpen(false)}
        onOk={() => {
          setWarningOpen(false);
          onEdit();
        }}
      >
        <p style={{ marginTop: 0 }}>
          Менять формулировки, добавлять вопросы и варианты можно. Удалять вопросы, менять их тип и
          удалять варианты нельзя — иначе старые ответы потеряют смысл.
        </p>
        <p style={{ marginBottom: 0 }}>
          Каждый ответ хранит форму в том виде, в каком её видел респондент, поэтому уже полученные
          ответы не изменятся.
        </p>
      </Modal>
    </div>
  );
};
