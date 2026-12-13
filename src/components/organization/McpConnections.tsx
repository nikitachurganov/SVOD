import { Card, Flex, Typography } from 'antd';
import { AccountSkeleton } from '@/shared/ui/skeletons/AccountSkeleton';
import { AppPopconfirm as Popconfirm } from '@/shared/ui/AppConfirm';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { AppAlert as Alert } from '@/shared/ui/AppAlert';
import { useEffect, useState } from 'react';
import { getMcpConnections, revokeMcpConnection } from '../../shared/api/mcp.api';

export function McpConnections() {
  const [data, setData] = useState<Awaited<ReturnType<typeof getMcpConnections>>>();
  const [error, setError] = useState('');
  const [revoking, setRevoking] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();
    getMcpConnections(controller.signal).then(setData).catch(() => {
      if (!controller.signal.aborted) setError('Не удалось загрузить MCP-подключения.');
    });
    return () => controller.abort();
  }, []);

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
    <Card title="MCP-подключения">
      <Flex vertical gap={12}>
        {error && <Alert type="error" showIcon message={error} />}
        {!data && !error && <AccountSkeleton section="integrations" />}
        {data && (
          data.url ? (
            <>
              <Typography.Text>
                Добавьте адрес MCP-сервера в Claude, Cursor или ChatGPT. Выберите OAuth, войдите в СВОД и укажите команду.
              </Typography.Text>
              <Typography.Text
                code
                copyable={{ text: data.url, tooltips: ['Скопировать адрес MCP', 'Адрес скопирован'] }}
                style={{ overflowWrap: 'anywhere' }}
              >
                {data.url}
              </Typography.Text>
              <Typography.Text strong>Подключённые приложения</Typography.Text>
              {data.connections.length === 0 && <Typography.Text type="secondary">Пока нет подключений.</Typography.Text>}
              {data.connections.map((item) => (
                <Flex key={item.id} wrap justify="space-between" align="center" gap={12}>
                  <Flex vertical>
                    <Typography.Text strong>{item.client_name}</Typography.Text>
                    <Typography.Text type="secondary">
                      {item.team_name} · {item.allow_write ? 'Чтение и запись' : 'Чтение'}
                    </Typography.Text>
                    <Typography.Text type="secondary">
                      {new Date(item.created_at).toLocaleString('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })}
                    </Typography.Text>
                  </Flex>
                  <Popconfirm title="Отключить клиент?" okText="Отключить" cancelText="Отмена" onConfirm={() => revoke(item.id)}>
                    <Button danger loading={revoking === item.id}>Отключить</Button>
                  </Popconfirm>
                </Flex>
              ))}
            </>
          ) : <Typography.Text type="secondary">MCP пока недоступен на этом сервере.</Typography.Text>
        )}
      </Flex>
    </Card>
  );
}
