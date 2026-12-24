import { SurveyText } from './SurveyText';
import { isDivider, type FormPageInstance } from '@/shared/types/form-builder.types';
import { Suspense, useCallback, useEffect, useId, useRef, useState } from 'react';
import { Tag } from '@/components/ui/tag';
import { statusTone } from '@/shared/ui/statusTone';
import { Result } from '@/components/ui/display';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { X } from 'lucide-react';
import { IconButton } from '@/components/ui/icon-button';
import { CheckCircleFilled } from '@/shared/ui/materialIcons';
import { collectFieldIds } from '@/shared/formily/collectFieldIds';
import {
  FormFillRenderer,
  type FormFillRendererHandle,
} from './FormFillRenderer';
import { FormFillWizardLayout } from './FormFillWizardLayout';
import { PublicFormConsent } from './PublicFormConsent';
import { PublicFormInfo } from './PublicFormInfo';
import { useFormStore } from '@/shared/hooks/useFormStore';
import { FormTextBlock } from '@/shared/formily/components/FormTextBlock';
import { surveyPath } from '@/shared/survey-logic/surveyLogic';
import { useSurveyNavigation } from '@/shared/survey-logic/useSurveyNavigation';
import { PublicFormSkeleton } from '@/shared/ui/skeletons/PageSkeletons';

type SurveyFillProps = {
  title: string;
  description?: string;
  organizationName?: string | null;
  pages: FormPageInstance[];
} & (
  | { mode: 'public'; onSubmit: (values: Record<string, unknown>) => Promise<void>; onExit?: never; embedded?: never }
  | { mode: 'draft' | 'preview'; onSubmit?: never; onExit: () => void; embedded: boolean }
);

export function SurveyFill({ title, description, organizationName, pages, mode, onSubmit, onExit, embedded }: SurveyFillProps) {
  const preview = mode !== 'public';
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [cookieConsent, setCookieConsent] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const consentId = useId();
  const requiresConsent = mode === 'public';
  const submittingRef = useRef(false);
  /** Ending screen chosen by a jump; null shows the default thanks */
  const [endingIndex, setEndingIndex] = useState<number | null>(null);

  const formStore = useFormStore();
  const fillRef = useRef<FormFillRendererHandle>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  const nav = useSurveyNavigation(pages);
  const { onValuesChange: updateNavigationValues } = nav;
  const handleValuesChange = useCallback((values: Record<string, unknown>) => {
    updateNavigationValues(values);
    setConsentError(false);
  }, [updateNavigationValues]);
  const hasQuestions = nav.current >= 0;

  const currentPage = hasQuestions ? pages[nav.current] : undefined;
  const isFirst = nav.isFirst;
  const isLast = nav.isLast;

  useEffect(() => {
    if (consentError && !submitting) document.getElementById(consentId)?.focus();
  }, [consentError, consentId, submitting]);

  const scrollToTop = () => {
    contentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNext = async () => {
    if (!currentPage || submittingRef.current) return;
    try {
      // Saved previews allow browsing. Drafts validate the route like the public form.
      if (mode !== 'preview') await fillRef.current?.validateFields(collectFieldIds(currentPage.fields).filter((id) => nav.shown.has(id)));
    } catch {
      return; // inline validation errors
    }
    setSubmitError(null);
    const step = nav.goNext(fillRef.current?.getFieldsValue() ?? {});
    // The answer just given ends the survey (the button had no time to change): send right away
    if (step.kind === 'end') {
      void handleSubmit();
      return;
    }
    setConsentError(false);
    scrollToTop();
  };

  const handlePrev = () => {
    setSubmitError(null);
    setConsentError(false);
    nav.goBack();
    scrollToTop();
  };

  const handleSubmit = useCallback(async () => {
    if (submittingRef.current) return;
    setSubmitError(null);
    setConsentError(false);
    const raw = fillRef.current?.getFieldsValue() ?? {};
    const path = surveyPath(pages, raw);
    if (mode === 'preview') {
      // The author only looks at the form: nothing is validated, sent or stored
      setEndingIndex(path.ending);
      setSubmitted(true);
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      try {
        // Only the pages on the respondent's path: required questions of other branches stay empty
        await fillRef.current?.validateFields(
          path.pages.flatMap((index) => collectFieldIds(pages[index].fields)).filter((id) => path.shown.has(id)),
        );
      } catch {
        scrollToTop();
        return;
      }

      if (!fillRef.current) return;
      if (requiresConsent && !cookieConsent) {
        setConsentError(true);
        return;
      }

      if (mode === 'public') await onSubmit(raw);
      setEndingIndex(path.ending);
      setSubmitted(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Не удалось отправить ответы.',
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [mode, onSubmit, pages, requiresConsent, cookieConsent]);

  const previewBar = preview && embedded ? (
    <div className="survey-preview-bar" role="status">
      <strong style={{ fontSize: 'var(--text-base)' }}>Предпросмотр</strong>
      <IconButton variant="ghost" size="sm" onClick={onExit} aria-label="Закрыть предпросмотр">
        <X aria-hidden />
      </IconButton>
    </div>
  ) : preview ? (
    <div className="survey-preview-bar" role="status">
      <span>
        <Tag tone={statusTone("blue")} style={{ marginInlineEnd: 8 }}>
          Предпросмотр
        </Tag>
        Так форму увидит респондент. Ответы не сохраняются и не попадают в статистику.
      </span>
      <Button onClick={onExit}>Вернуться к опросу</Button>
    </div>
  ) : null;

  const finishLabel = mode === 'draft' ? 'Пройти заново' : embedded ? 'Закрыть' : 'Вернуться к опросу';
  const finishPreview = () => {
    if (mode !== 'draft') return onExit?.();
    formStore.resetFields();
    nav.reset();
    setCookieConsent(false);
    setEndingIndex(null);
    setSubmitted(false);
  };

  const endingPage = endingIndex !== null ? pages[endingIndex] : undefined;
  const endingBlocks = endingPage?.fields.filter((field) => field.type === 'textBlock' && !isDivider(field)) ?? [];

  if (submitted && endingBlocks.length > 0) {
    // Ending screen of the branch: the author's own text instead of the default thanks
    return (
      <div className="public-form-flow">
        {previewBar}
        <div className="public-form-flow--centered public-form-flow--fade-in" style={{ flex: 1 }}>
          <div style={{ maxWidth: 560, width: '100%', padding: '0 var(--space-16px)', textAlign: 'center' }}>
            <CheckCircleFilled style={{ color: 'var(--app-success)', fontSize: 56, marginBottom: 'var(--space-16px)' }} />
            {endingBlocks.map((block) => (
              <FormTextBlock key={block.id} title={block.label} text={block.description} />
            ))}
            {preview && (
              <p style={{ color: 'var(--app-text-secondary)', fontSize: 13, marginTop: 'var(--space-16px)' }}>
                В предпросмотре ответы не сохраняются и не попадают в статистику.
              </p>
            )}
            {preview && (
              <Button type="primary" onClick={finishPreview} style={{ marginTop: 'var(--space-8px)' }}>
                {finishLabel}
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="public-form-flow">
        {previewBar}
        <div className="public-form-flow--centered public-form-flow--fade-in" style={{ flex: 1 }}>
          {preview ? (
            <Result
              icon={<CheckCircleFilled style={{ color: 'var(--app-success)', fontSize: 64 }} />}
              title="Спасибо за участие!"
              subTitle="В предпросмотре ответы не сохраняются и не попадают в статистику."
              extra={
                <Button type="primary" onClick={finishPreview}>
                  {finishLabel}
                </Button>
              }
            />
          ) : (
            <Result
              icon={<CheckCircleFilled style={{ color: 'var(--app-success)', fontSize: 64 }} />}
              title="Спасибо за участие!"
              subTitle="Ваши ответы сохранены. Это окно можно закрыть."
            />
          )}
        </div>
      </div>
    );
  }

  const actions = (
    <div className="public-form-flow__submit-bar">
      {!isFirst && (
        <Button size="middle" onClick={handlePrev} disabled={submitting}>
          Назад
        </Button>
      )}
      {isLast ? (
        <Button size="middle" type="primary" onClick={() => void handleSubmit()} loading={submitting}>
          {submitting ? 'Отправка…' : 'Отправить ответы'}
        </Button>
      ) : (
        <Button size="middle" type="primary" onClick={() => void handleNext()} disabled={submitting}>
          Далее
        </Button>
      )}
    </div>
  );

  const form = (
    <div className="public-form-flow public-form-flow--fill">
      {previewBar}
      <div className="public-form-flow__fill-main">
        <FormFillWizardLayout
          contentRef={contentRef}
          notification={
            submitError ? (
              <Alert
                type="error"
                message="Ошибка отправки"
                description={submitError}
                closable
                onClose={() => setSubmitError(null)}
                style={{ marginBottom: 'var(--space-16px)' }}
              />
            ) : null
          }
          actions={hasQuestions ? actions : undefined}
          branded
          headerActions={<PublicFormInfo />}
        >
          <h1 className="public-form-flow__form-title"><SurveyText>{title}</SurveyText></h1>
          {isFirst && description && (
            <p style={{ color: 'var(--app-text-secondary)' }}><SurveyText>{description}</SurveyText></p>
          )}
          {isFirst && organizationName && (
            <p style={{ color: 'var(--app-text-secondary)', fontSize: 13 }}>
              {organizationName}
            </p>
          )}

          {hasQuestions ? (
            <FormFillRenderer
              ref={fillRef}
              pages={pages}
              pageIndex={nav.current}
              shown={nav.shown}
              legacyStore={formStore}
              onValuesChange={handleValuesChange}
            />
          ) : (
            <p style={{ color: 'var(--app-text-secondary)' }}>В этом опросе пока нет вопросов.</p>
          )}
          {hasQuestions && isLast && (
            <PublicFormConsent
              id={consentId}
              checked={cookieConsent}
              required={requiresConsent}
              invalid={consentError}
              disabled={submitting}
              onChange={(checked) => {
                setCookieConsent(checked);
                if (checked) setConsentError(false);
              }}
            />
          )}
        </FormFillWizardLayout>
      </div>
    </div>
  );
  return <Suspense fallback={<PublicFormSkeleton embedded={embedded} />}>{form}</Suspense>;
}
