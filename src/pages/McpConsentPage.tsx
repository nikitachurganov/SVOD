import { Card, Flex, Spin, Typography } from 'antd';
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
    <Flex vertical gap={16}>
      {error && <Alert type="error" showIcon message={error} />}
      {!preview && !error && <Spin aria-label="Загружаем запрос на подключение" />}
      {preview && (
        <>
          <Typography.Text>
            <strong>{preview.client_name}</strong> запрашивает доступ к СВОДу.
            После подтверждения вы вернётесь в <strong>{preview.callback_host}</strong>.
          </Typography.Text>
          {preview.teams.length > 0 ? (
            <McpAccess teams={preview.teams} value={access} onChange={setAccess} disabled={busy} />
          ) : (
            <Alert type="info" message="Сначала создайте команду в СВОДе или вступите в неё." />
          )}
          <Flex gap={8} wrap>
            <Button type="primary" disabled={!preview.teams.length} loading={busy} onClick={() => void decide(true)}>Подключить</Button>
            <Button disabled={busy} onClick={() => void decide(false)}>Отклонить</Button>
          </Flex>
        </>
      )}
      {!preview && error && <Link to={MCP_PROFILE_PATH}>К интеграциям</Link>}
    </Flex>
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
    <Flex align="center" justify="center" style={{ minHeight: '100dvh', padding: 20 }}>
      <Card title="Подключение к СВОДу через MCP" style={{ width: '100%', maxWidth: 520 }}>
        {isAuthLoading ? <Spin /> : <ConsentForm key={request} request={request} />}
      </Card>
    </Flex>
  );
}
