import { useEffect, useRef } from 'react';
import { Spin } from 'antd';
import { useNavigate } from 'react-router-dom';
import { finishOAuthSignIn } from '../shared/api/auth.api';
import { useAuth } from '../shared/hooks/auth.hooks';
import { HOME_PATH } from '../shared/config/appMode';
import { markRegistrationPending } from '../shared/analytics/metrika';

/**
 * Where the server sends the person after Yandex ID: the token comes in the URL fragment
 * (`#access_token=...`), so it never reaches a server or a log. It is taken out of the address bar
 * at once, kept like the token of a password sign-in, and the person goes on to the page they wanted.
 */
export const OAuthCallbackPage = () => {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const handled = useRef(false);

  useEffect(() => {
    // The effect runs twice in development; the fragment can be used only once
    if (handled.current) return;
    handled.current = true;

    const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const token = fragment.get('access_token');
    // The server marks an account it has just created: for Yandex ID, signing up and signing in are one flow
    const isNewUser = fragment.get('new_user') === '1';
    window.history.replaceState(null, '', window.location.pathname);

    if (!token) {
      navigate('/auth', { replace: true });
      return;
    }
    if (isNewUser) markRegistrationPending();

    const next = finishOAuthSignIn(token);
    void refreshProfile().then(() => navigate(next || HOME_PATH, { replace: true }));
  }, [navigate, refreshProfile]);

  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
      <Spin size="large" />
    </div>
  );
};
