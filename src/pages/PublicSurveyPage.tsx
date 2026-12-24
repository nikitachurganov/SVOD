import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Result } from '@/components/ui/display';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { useNavigate, useParams } from 'react-router-dom';
import { OrganizationContext } from '../shared/context/organization.context';
import {
  PublicSurveyError,
  getPublicSurvey,
  getSurveyById,
  submitPublicSurvey,
  type PublicSurvey,
} from '../shared/api/surveys.api';
import { pagesPayloadToInstances } from '../shared/api/forms.api';
import { collectLeafFields } from '../shared/formily/collectFieldIds';
import { serializeFormValuesWithFields } from '../shared/formily/formSubmit.utils';
import { SurveyFill } from '../shared/ui/form-fill/SurveyFill';
import { pruneAnswers } from '../shared/survey-logic/surveyLogic';
import { PublicFormSkeleton } from '../shared/ui/skeletons/PageSkeletons';

type LoadedSurvey = PublicSurvey & { organization_id?: string };

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; survey: LoadedSurvey }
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
  const organizations = useContext(OrganizationContext)?.organizations;
  const startedAtRef = useRef(0);

  useEffect(() => {
    if (!source) return;
    let cancelled = false;
    const load: Promise<LoadedSurvey> = preview
      ? getSurveyById(source).then((detail) => ({
          name: detail.name,
          description: detail.description,
          pages: detail.pages,
          organization_name: null,
          organization_id: detail.organization_id,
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
  useEffect(() => {
    if (survey && !onClose) document.title = survey.name;
  }, [survey, onClose]);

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

  const { name, description, organization_name, organization_id, anonymous } = state.survey;
  if (preview) {
    const organization = !anonymous && organizations?.find((org) => org.id === organization_id);
    return <SurveyFill mode="preview" title={name} description={description} pages={pages}
      organizationName={organization ? organization.name : null} embedded={!!onClose} onExit={goBack} />;
  }

  const submit = async (raw: Record<string, unknown>) => {
    if (!token) throw new Error('Опрос недоступен.');
    try {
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
    } catch (err) {
      throw err instanceof PublicSurveyError ? err : new Error('Не удалось отправить ответы.');
    }
  };

  return <SurveyFill mode="public" title={name} description={description} pages={pages}
    organizationName={organization_name} onSubmit={submit} />;
};
