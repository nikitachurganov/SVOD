import { Card, Flex, Typography } from 'antd';
import { AccountSkeleton } from '@/shared/ui/skeletons/AccountSkeleton';
import { AppPopconfirm as Popconfirm } from '@/shared/ui/AppConfirm';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { useEffect, useState } from 'react';
import { getMcpConnections, revokeMcpConnection } from '../../shared/api/mcp.api';
import { McpSetupGuide } from './McpSetupGuide';

export function McpConnections() {
  const [data, setData] = useState<Awaited<ReturnType<typeof getMcpConnections>>>();
  const [error, setError] = useState('');
  const [revoking, setRevoking] = useState<string>();
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    getMcpConnections(controller.signal).then((result) => {
      if (!controller.signal.aborted) setData(result);
    }).catch(() => {
      if (!controller.signal.aborted) setError('Не удалось загрузить MCP-подключения.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [refresh]);

  const refreshButton = (
    <Button size="small" loading={loading} disabled={!!revoking} onClick={() => {
      setError('');
      setLoading(true);
      setRefresh((value) => value + 1);
    }}>Обновить список</Button>
  );

  const revoke = async (id: string) => {
    setRevoking(id);
    setError('');
    try {
      await revokeMcpConnection(id);
      setData((current) => current && { ...current, connections: current.connections.filter((item) => item.id !== id) });
    } catch {
      setError('Не удалось отключить клиент. Попробуйте ещё раз.');
    } finally {
      setRevoking(undefined);
    }
  };

  return (
    <Card title="Подключение ИИ через MCP" styles={{ body: { padding: 'clamp(12px, 3vw, 24px)' } }}>
      <Flex vertical gap={12}>
        {error && <Alert type="error" showIcon message={error} />}
        {!data && error && refreshButton}
        {!data && !error && <AccountSkeleton section="integrations" />}
        {data && (
          data.url ? (
            <>
              <McpSetupGuide url={data.url} />
              <Flex wrap gap={8} justify="space-between" align="center" className="mt-2 border-0 border-t border-solid border-border pt-4">
                <Typography.Text strong>Подключённые приложения</Typography.Text>
                {refreshButton}
              </Flex>
              {data.connections.length === 0 && <Typography.Text type="secondary">Пока нет подключений.</Typography.Text>}
              {data.connections.map((item) => (
                <Flex key={item.id} wrap justify="space-between" align="center" gap={12}>
                  <Flex vertical>
                    <Typography.Text strong>{item.client_name}</Typography.Text>
                    <Typography.Text type="secondary">
                      {item.all_teams ? 'Все команды аккаунта' : item.team_name} · {item.allow_write
                        ? (item.all_teams ? 'Запись по правам в команде' : 'Чтение и запись') : 'Только чтение'}
                    </Typography.Text>
                    <Typography.Text type="secondary">
                      {new Date(item.created_at).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })}
                    </Typography.Text>
                  </Flex>
                  <Popconfirm title="Отключить клиент?" okText="Отключить" cancelText="Отмена" onConfirm={() => revoke(item.id)}>
                    <Button danger disabled={loading || !!revoking} loading={revoking === item.id}>Отключить</Button>
                  </Popconfirm>
                </Flex>
              ))}
              {data.connections.some((item) => !item.all_teams) && (
                <Typography.Text type="secondary">
                  Чтобы работать со всеми командами через одно подключение, подключите аккаунт заново
                  и оставьте «Все команды аккаунта». Старые подключения останутся привязаны к своим командам.
                </Typography.Text>
              )}
            </>
          ) : <Typography.Text type="secondary">MCP пока недоступен на этом сервере.</Typography.Text>
        )}
      </Flex>
    </Card>
  );
}
