import { useEffect, useRef, useState } from 'react';
import { Loading } from '@/shared/ui/Loading';
import { Result } from '@/components/ui/display';
import { AppButton as Button } from '@/shared/ui/AppButton';
import axios from 'axios';
import { Navigate, useNavigate, useParams } from 'react-router-dom';

import { createSurveyFromDemo } from '../shared/api/surveys.api';
import { useAuth } from '../shared/hooks/auth.hooks';
import { useOrganization } from '../shared/hooks/organization.hooks';
import { HOME_PATH } from '../shared/config/appMode';
import { demoSurveyPath, rememberPendingDemoDraft } from '../shared/lib/pendingDemoDraft';

const LANDING_URL = 'https://svodservice.ru';

const FullPageSpin = () => (
  <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
    <Loading size="large" />
  </div>
);

/**
 * /demo/:token — the button «continue in the service» on svodservice.ru leads here.
 * A guest is asked to create an account (or sign in) first; the draft waits on the server.
 * The token is also kept in this browser: confirming the mailbox or signing in later,
 * outside the page that was opened here, still brings the survey in (see App: ProtectedLayout).
 */
export const DemoDraftEntryPage = () => {
  const { token = '' } = useParams();
  const { user, isAuthLoading } = useAuth();

  useEffect(() => {
    if (!isAuthLoading && !user && token) rememberPendingDemoDraft(token);
  }, [isAuthLoading, user, token]);

  if (isAuthLoading) return <FullPageSpin />;
  if (user) return <Navigate to={demoSurveyPath(token)} replace />;
  return (
    <Navigate
      to="/auth"
      replace
      state={{
        from: demoSurveyPath(token),
        mode: 'signUp',
        notice: 'Создайте аккаунт или войдите — опрос с лендинга сразу появится в нём.',
      }}
    />
  );
};

/** /surveys/from-demo/:token — the draft becomes a survey of this account and opens */
export const SurveyFromDemoPage = () => {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const { activeOrganization } = useOrganization();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!activeOrganization || started.current) return;
    started.current = true;
    createSurveyFromDemo(activeOrganization.id, token)
      // Straight into the form builder: the person came to edit the questions the AI wrote
      .then((survey) => navigate(`/surveys/${survey.id}/edit`, { replace: true }))
      .catch((err: unknown) => {
        const detail = axios.isAxiosError(err) ? err.response?.data?.detail : null;
        setError(typeof detail === 'string' ? detail : 'Не удалось перенести опрос. Попробуйте ещё раз.');
      });
  }, [activeOrganization, navigate, token]);

  if (error) {
    return (
      <Result
        status="warning"
        title="Опрос не перенесён"
        subTitle={error}
        extra={[
          <Button key="new" type="primary" onClick={() => navigate('/surveys/create')}>
            Создать опрос
          </Button>,
          <Button key="landing" href={LANDING_URL}>
            Вернуться на сайт
          </Button>,
          <Button key="home" type="link" onClick={() => navigate(HOME_PATH)}>
            К опросам
          </Button>,
        ]}
      />
    );
  }

  return <FullPageSpin />;
};
