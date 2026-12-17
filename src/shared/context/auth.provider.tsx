import api from '../lib/api';
import { isSupportView, SUPPORT_STOP } from '../lib/diagnosticAccess';
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  signInWithEmail,
  signOut as signOutRequest,
  signUpWithEmail,
} from '../api/auth.api';
import { getProfileById } from '../api/profiles.api';
import type { UserProfile } from '../../types/profile';
import { AuthContext, type AuthContextValue } from './auth.context';
import { attributionGoalParams } from '../analytics/attribution';
import {
  clearRegistrationPending,
  flushRegistration,
  markRegistrationPending,
  setTrackedUser,
} from '../analytics/metrika';
import { ServerDownNotice } from '../ui/ServerDownNotice';

const SESSION_RETRY_MS = 3000;

const hasAccessToken = (): boolean => {
  if (typeof window === 'undefined') return false;
  return !!localStorage.getItem('access_token');
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AuthContextValue['user']>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(hasAccessToken);
  const [isServerDown, setIsServerDown] = useState(false);

  const applyProfile = useCallback((p: UserProfile | null) => {
    if (p) {
      setUser({ id: p.id, email: p.email });
      setProfile(p);
      if (isSupportView) return;
      // Метрика: кто смотрит (администраторы не считаются) и, если человек только что зарегистрировался, цель
      setTrackedUser({ id: p.id, role: p.role });
      flushRegistration(p.id, attributionGoalParams());
      return;
    }
    if (isSupportView) {
      window.dispatchEvent(new Event(SUPPORT_STOP));
      return;
    }
    setTrackedUser(null);
    clearRegistrationPending();
    setUser(null);
    setProfile(null);
    localStorage.removeItem('access_token');
  }, []);

  const loadProfile = useCallback(async () => {
    const token = localStorage.getItem('access_token');
    if (!token) {
      applyProfile(null);
      return;
    }

    applyProfile(await getProfileById('me'));
  }, [applyProfile]);

  useEffect(() => {
    if (!hasAccessToken()) return;

    let cancelled = false;
    let retry: number | undefined;
    const restoreSession = () => {
      getProfileById('me')
        .then((p) => {
          if (cancelled) return;
          setIsServerDown(false);
          applyProfile(p);
          setIsAuthLoading(false);
        })
        .catch(() => {
          // The server could not answer: keep the session and ask again
          if (cancelled) return;
          setIsServerDown(true);
          retry = window.setTimeout(restoreSession, SESSION_RETRY_MS);
        });
    };
    restoreSession();

    return () => {
      cancelled = true;
      window.clearTimeout(retry);
    };
  }, [applyProfile]);

  const signIn = useCallback(
    async (payload: Parameters<AuthContextValue['signIn']>[0]) => {
      await signInWithEmail(payload);
      await loadProfile();
    },
    [loadProfile],
  );

  const signUp = useCallback(
    async (payload: Parameters<AuthContextValue['signUp']>[0]) => {
      const result = await signUpWithEmail(payload);
      // Аккаунт создан: цель регистрации уйдёт, когда загрузится профиль и появится id
      markRegistrationPending();
      await loadProfile();
      return result;
    },
    [loadProfile],
  );

  const signOut = useCallback(async () => {
    if (isSupportView) {
      window.dispatchEvent(new Event(SUPPORT_STOP));
      return;
    }
    if (profile?.role === 'admin') {
      await api.post('/admin/support-sessions/sign-out', {}, {timeout: 3000}).catch(() => undefined);
    }
    await signOutRequest();
    setUser(null);
    setProfile(null);
  }, [profile?.role]);

  const refreshProfile = useCallback(async () => {
    // A refresh that cannot reach the server changes nothing: what is on screen stays
    await loadProfile().catch(() => undefined);
  }, [loadProfile]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      isAuthLoading,
      signIn,
      signUp,
      signOut,
      refreshProfile,
    }),
    [user, profile, isAuthLoading, signIn, signUp, signOut, refreshProfile],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {isServerDown && <ServerDownNotice />}
    </AuthContext.Provider>
  );
};
