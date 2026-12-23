import { Loading } from '@/shared/ui/Loading';
import { AppCard } from '@/shared/ui/AppCard';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { isAxiosError } from 'axios';
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { decideMcpConsent, getMcpConsent } from '../shared/api/mcp.api';
import { MCP_PROFILE_PATH } from '../shared/config/mcp';
import { McpAccess } from '../components/organization/McpAccess';
import { useAuth } from '../shared/hooks/auth.hooks';

const errorMessage = (error: unknown) => {
  const detail: unknown = isAxiosError(error) ? error.response?.data?.detail : null;
  return typeof detail === 'string' ? detail : 'Не удалось обработать подключение. Попробуйте ещё раз.';
};

function ConsentForm({ request }: { request: string }) {
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof getMcpConsent>>>();
  const [access, setAccess] = useState({ scope: 'all', allowWrite: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getMcpConsent(request, controller.signal).then((data) => {
      if (controller.signal.aborted) return;
      setPreview(data);
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted) setError(errorMessage(failure));
    });
    return () => controller.abort();
  }, [request]);

  const decide = async (approved: boolean) => {
    setBusy(true);
    setError('');
    try {
      const { redirect_uri } = await decideMcpConsent(
        request, approved ? access.scope : null, access.allowWrite,
      );
      window.location.replace(redirect_uri);
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col" style={{ gap: 16 }}>
      {error && <Alert type="error" showIcon message={error} />}
      {!preview && !error && <Loading aria-label="Загружаем запрос на подключение" />}
      {preview && (
        <>
          <span>
            <strong>{preview.client_name}</strong> запрашивает доступ к СВОДу.
            После подтверждения вы вернётесь в <strong>{preview.callback_host}</strong>.
          </span>
          {preview.teams.length > 0 ? (
            <McpAccess teams={preview.teams} value={access} onChange={setAccess} disabled={busy} />
          ) : (
            <Alert type="info" message="Сначала создайте команду в СВОДе или вступите в неё." />
          )}
          <div className="flex flex-wrap" style={{ gap: 8 }}>
            <Button type="primary" disabled={!preview.teams.length} loading={busy} onClick={() => void decide(true)}>Подключить</Button>
            <Button disabled={busy} onClick={() => void decide(false)}>Отклонить</Button>
          </div>
        </>
      )}
      {!preview && error && <Link to={MCP_PROFILE_PATH}>К интеграциям</Link>}
    </div>
  );
}

export function McpConsentPage() {
  const { user, isAuthLoading } = useAuth();
  const location = useLocation();
  const [params] = useSearchParams();
  const request = params.get('request');

  if (!request) return <Navigate to={MCP_PROFILE_PATH} replace />;
  if (!isAuthLoading && !user) {
    return <Navigate to="/auth" replace state={{ from: location.pathname + location.search }} />;
  }
  return (
    <div className="flex items-center justify-center" style={{ minHeight: '100dvh', padding: 'var(--space-20px)' }}>
      <AppCard title="Подключение к СВОДу через MCP" style={{ width: '100%', maxWidth: 520 }}>
        {isAuthLoading ? <Loading /> : <ConsentForm key={request} request={request} />}
      </AppCard>
    </div>
  );
}
