import { SurveyText } from '../shared/ui/form-fill/SurveyText';
import { isDivider } from '../shared/types/form-builder.types';
import { Suspense, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Tag } from '@/components/ui/tag';
import { statusTone } from '@/shared/ui/statusTone';
import { Result } from '@/components/ui/display';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { CheckCircleFilled, CloseOutlined } from '../shared/ui/materialIcons';
import { useNavigate, useParams } from 'react-router-dom';

import {
  PublicSurveyError,
  getPublicSurvey,
  getSurveyById,
  submitPublicSurvey,
  type PublicSurvey,
} from '../shared/api/surveys.api';
import { pagesPayloadToInstances } from '../shared/api/forms.api';
import { collectFieldIds, collectLeafFields } from '../shared/formily/collectFieldIds';
import { serializeFormValuesWithFields } from '../shared/formily/formSubmit.utils';
import {
  FormFillRenderer,
  type FormFillRendererHandle,
} from '../shared/ui/form-fill/FormFillRenderer';
import { FormFillWizardLayout } from '../shared/ui/form-fill/FormFillWizardLayout';
import { PublicFormConsent } from '../shared/ui/form-fill/PublicFormConsent';
import { PublicFormInfo } from '../shared/ui/form-fill/PublicFormInfo';
import { useFormStore } from '../shared/hooks/useFormStore';
import { FormTextBlock } from '../shared/formily/components/FormTextBlock';
import { pruneAnswers, surveyPath } from '../shared/survey-logic/surveyLogic';
import { useSurveyNavigation } from '../shared/survey-logic/useSurveyNavigation';
import { PublicFormSkeleton } from '../shared/ui/skeletons/PageSkeletons';

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; survey: PublicSurvey }
  | { status: 'error'; error: PublicSurveyError };

interface PublicSurveyPageProps {
  /**
   * Preview for the survey's author: the form is taken from the survey itself (open, stopped or
   * draft alike) and nothing is ever sent — no response is created, the statistics stay as is.
   */
  preview?: boolean;
  /** Preview inside a modal: the survey is given directly and "back" closes the modal instead of navigating */
  surveyId?: string;
  onClose?: () => void;
}

export const PublicSurveyPage = ({ preview = false, surveyId: surveyIdProp, onClose }: PublicSurveyPageProps) => {
  const { token, id: routeSurveyId } = useParams<{ token: string; id: string }>();
  const surveyId = surveyIdProp ?? routeSurveyId;
  const source = preview ? surveyId : token;
  return <PublicSurveyFill key={`${preview ? 'preview' : 'public'}:${source ?? ''}`}
    preview={preview} surveyId={surveyId} token={token} onClose={onClose} />;
};

const PublicSurveyFill = ({ preview, surveyId, token, onClose }: PublicSurveyPageProps & { token?: string }) => {
  const navigate = useNavigate();
  const goBack = () => (onClose ? onClose() : navigate(`/surveys/${surveyId}/form`));
  const source = preview ? surveyId : token;
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [cookieConsent, setCookieConsent] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const consentId = useId();
  const requiresConsent = !preview && !onClose;
  const submittingRef = useRef(false);
  /** Ending screen chosen by a jump; null shows the default thanks */
  const [endingIndex, setEndingIndex] = useState<number | null>(null);

  const formStore = useFormStore();
  const fillRef = useRef<FormFillRendererHandle>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!source) return;
    let cancelled = false;
    setState({ status: 'loading' });
    const load: Promise<PublicSurvey> = preview
      ? getSurveyById(source).then((detail) => ({
          name: detail.name,
          description: detail.description,
          pages: detail.pages,
          organization_name: null,
          anonymous: detail.anonymous,
        }))
      : getPublicSurvey(source);
    load
      .then((survey) => {
        if (cancelled) return;
        startedAtRef.current = Date.now();
        setState({ status: 'ready', survey });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setState({
          status: 'error',
          error:
            err instanceof PublicSurveyError
              ? err
              : new PublicSurveyError('unknown', 'Не удалось загрузить опрос.'),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [source, preview]);

  const survey = state.status === 'ready' ? state.survey : null;

  // All pages, empty and ending ones included: jumps refer to pages by id, and the navigation
  // passes empty pages through and shows ending screens only after sending
  const pages = useMemo(() => (survey ? pagesPayloadToInstances(survey.pages) : []), [survey]);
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
    if (survey && !onClose) document.title = survey.name;
  }, [survey, onClose]);

  useEffect(() => {
    if (consentError && !submitting) document.getElementById(consentId)?.focus();
  }, [consentError, consentId, submitting]);

  const scrollToTop = () => {
    contentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNext = async () => {
    if (!currentPage || submittingRef.current) return;
    try {
      // The author only looks through the pages: nothing has to be filled in to go on
      if (!preview) await fillRef.current?.validateFields(collectFieldIds(currentPage.fields).filter((id) => nav.shown.has(id)));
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
    if ((!token && !preview) || submittingRef.current) return;
    setSubmitError(null);
    setConsentError(false);
    const raw = fillRef.current?.getFieldsValue() ?? {};
    const path = surveyPath(pages, raw);
    if (preview) {
      // The author only looks at the form: nothing is validated, sent or stored
      setEndingIndex(path.ending);
      setSubmitted(true);
      return;
    }
    if (!token) return;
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

      const leaves = pages.flatMap((page) => collectLeafFields(page.fields));
      // Answers left on a branch the respondent turned away from are not sent
      const answers = pruneAnswers(pages, raw, serializeFormValuesWithFields(raw, leaves));
      await submitPublicSurvey(token, {
        answers,
        // The server accepts 0…7 days; a long-open or clock-shifted tab must not fail the whole send
        duration_seconds: Math.min(
          Math.max(Math.round((Date.now() - startedAtRef.current) / 1000), 0),
          86400 * 7,
        ),
      });
      setEndingIndex(path.ending);
      setSubmitted(true);
    } catch (err) {
      setSubmitError(
        err instanceof PublicSurveyError ? err.message : 'Не удалось отправить ответы.',
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [token, preview, pages, requiresConsent, cookieConsent]);

  const previewBar = preview && onClose ? (
    <div className="survey-preview-bar" role="status">
      <strong style={{ fontSize: 'var(--text-base)' }}>Предпросмотр</strong>
      <Button type="text" icon={<CloseOutlined />} onClick={onClose} aria-label="Закрыть предпросмотр" />
    </div>
  ) : preview ? (
    <div className="survey-preview-bar" role="status">
      <span>
        <Tag tone={statusTone("blue")} style={{ marginInlineEnd: 8 }}>
          Предпросмотр
        </Tag>
        Так форму увидит респондент. Ответы не сохраняются и не попадают в статистику.
      </span>
      <Button onClick={goBack}>{onClose ? 'Закрыть' : 'Вернуться к опросу'}</Button>
    </div>
  ) : null;

  if (state.status === 'loading') {
    return <PublicFormSkeleton embedded={!!onClose} />;
  }

  if (state.status === 'error') {
    return (
      <div className="public-form-flow public-form-flow--centered">
        <Result
          status={state.error.code === 'closed' ? 'info' : 'warning'}
          title={state.error.code === 'closed' ? 'Опрос завершён' : 'Опрос недоступен'}
          subTitle={state.error.message}
          extra={
            preview ? (
              <Button onClick={goBack}>{onClose ? 'Закрыть' : 'Вернуться к опросу'}</Button>
            ) : undefined
          }
        />
      </div>
    );
  }

  const endingPage = endingIndex !== null ? pages[endingIndex] : undefined;
  const endingBlocks = endingPage?.fields.filter((field) => field.type === 'textBlock') ?? [];

  if (submitted && endingBlocks.length > 0) {
    // Ending screen of the branch: the author's own text instead of the default thanks
    return (
      <div className="public-form-flow">
        {previewBar}
        <div className="public-form-flow--centered public-form-flow--fade-in" style={{ flex: 1 }}>
          <div style={{ maxWidth: 560, width: '100%', padding: '0 var(--space-16px)', textAlign: 'center' }}>
            <CheckCircleFilled style={{ color: 'var(--app-success)', fontSize: 56, marginBottom: 'var(--space-16px)' }} />
            {endingBlocks.map((block) => (
              <FormTextBlock key={block.id} divider={isDivider(block)} title={block.label} text={block.description} />
            ))}
            {preview && (
              <p style={{ color: 'var(--app-text-secondary)', fontSize: 13, marginTop: 'var(--space-16px)' }}>
                Это предпросмотр: ответ не сохранён, статистика не изменилась.
              </p>
            )}
            {preview && (
              <Button type="primary" onClick={goBack} style={{ marginTop: 'var(--space-8px)' }}>
                {onClose ? 'Закрыть' : 'Вернуться к опросу'}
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
              title="Так выглядит завершение опроса"
              subTitle="Это предпросмотр: ответ не сохранён, статистика не изменилась."
              extra={
                <Button type="primary" onClick={goBack}>
                  {onClose ? 'Закрыть' : 'Вернуться к опросу'}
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
          branded={!onClose}
          headerActions={onClose ? undefined : <PublicFormInfo />}
        >
          <h1 className="public-form-flow__form-title"><SurveyText>{survey?.name ?? ''}</SurveyText></h1>
          {isFirst && survey?.description && (
            <p style={{ color: 'var(--app-text-secondary)' }}><SurveyText>{survey.description}</SurveyText></p>
          )}
          {isFirst && survey?.organization_name && (
            <p style={{ color: 'var(--app-text-secondary)', fontSize: 13 }}>
              {survey.organization_name}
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
          {hasQuestions && !onClose && isLast && (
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
  return <Suspense fallback={<PublicFormSkeleton embedded={!!onClose} />}>{form}</Suspense>;
};
