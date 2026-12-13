import api from '../lib/api';

export interface McpConnection {
  id: string;
  client_name: string;
  team_name: string | null;
  all_teams: boolean;
  allow_write: boolean;
  created_at: string;
}

export interface McpConsentPreview {
  client_name: string;
  callback_host: string;
  teams: { id: string; name: string; can_write: boolean }[];
}

export const getMcpConnections = async (signal: AbortSignal) =>
  (await api.get<{ url: string | null; connections: McpConnection[] }>('/mcp/connections', { signal })).data;

export const revokeMcpConnection = async (id: string) => {
  await api.delete(`/mcp/connections/${id}`);
};

export const getMcpConsent = async (request: string, signal: AbortSignal) =>
  (await api.post<McpConsentPreview>('/mcp/consent/preview', { request }, { signal })).data;

export const decideMcpConsent = async (request: string, scope: string | null, allowWrite: boolean) =>
  (await api.post<{ redirect_uri: string }>('/mcp/consent', {
    request, all_teams: scope === 'all', organization_id: scope === 'all' ? null : scope,
    allow_write: scope !== null && allowWrite,
  })).data;
