import type { InternalAxiosRequestConfig } from 'axios';
import { toast } from 'sonner';

// Fixed at bootstrap. Navigation within the customer UI must never restore the admin API.
export const isSupportView = typeof window !== 'undefined' && window.location.pathname === '/support-view';
export const SUPPORT_STOP = 'svod:support-stop';
let secret: string | undefined;
let teamId: string | null = null;

export function bindSupportSession(value?: string) {
  secret = value;
  teamId = null;
}

export const diagnosticTeam = {
  getItem: () => teamId,
  setItem: (_key: string, value: string) => { teamId = value; },
  removeItem: () => { teamId = null; },
};

const screens: Record<string, string> = {
  '/auth/me': 'account',
  '/organizations/my': 'teams',
  '/billing/subscription': 'subscription',
  '/billing/plans': 'plans',
  '/survey-projects': 'projects',
  '/surveys': 'list',
  '/surveys/counts': 'counts',
  '/survey-templates': 'templates',
  '/methodologies': 'methodologies',
};

const surveyScreens: Record<string, string> = {
  results: 'analytics',
  responses: 'responses',
  crosstab: 'crosstab',
  'ai-summary': 'summary',
  'external-analyses': 'external',
};

function workspaceRequest(path: string) {
  if (Object.hasOwn(screens, path)) return { screen: screens[path] };
  const project = /^\/survey-projects\/([\da-f-]+)$/.exec(path);
  if (project) return { screen: 'project', project_id: project[1] };
  const survey = /^\/surveys\/([\da-f-]+)(?:\/([a-z-]+))?$/.exec(path);
  if (survey && (!survey[2] || Object.hasOwn(surveyScreens, survey[2]))) {
    return { screen: survey[2] ? surveyScreens[survey[2]] : 'detail', survey_id: survey[1] };
  }
  const response = /^\/surveys\/([\da-f-]+)\/responses\/([\da-f-]+)$/.exec(path);
  if (response) return { screen: 'response', survey_id: response[1], response_id: response[2] };
  const answers = /^\/surveys\/([\da-f-]+)\/questions\/([^/]+)\/answers$/.exec(path);
  if (answers) return { screen: 'answers', survey_id: answers[1], field_id: decodeURIComponent(answers[2]) };
  const billing = /^\/billing\/teams\/([\da-f-]+)$/.exec(path);
  if (billing) return { screen: 'billing', organization_id: billing[1] };
  const members = /^\/organizations\/([\da-f-]+)\/members$/.exec(path);
  if (members) return { screen: 'members', organization_id: members[1] };
  const template = /^\/survey-templates\/([^/]+)$/.exec(path);
  if (template) return { screen: 'template', template_id: decodeURIComponent(template[1]) };
}

export const workspacePath = '/admin/support-view/workspace';

export function restrictSupportRequest(config: InternalAxiosRequestConfig) {
  const path = config.url ?? '';
  if (config.method === 'post') {
    if (!secret && /^\/admin\/users\/[a-f0-9-]+\/support-sessions$/.test(path)) return;
    if (/^\/admin\/support-sessions\/[a-f0-9-]+\/end$/.test(path) && config.headers.has('X-Support-Session')) return;
  }
  if (secret && config.method === 'get') {
    config.headers.set('X-Support-Session', secret);
    if (/^\/admin\/support-view\/(surveys|session|survey|results|profile)$/.test(path)) return;
    const request = workspaceRequest(path);
    if (request) {
      config.url = workspacePath;
      config.params = { organization_id: teamId, ...config.params, ...request };
      return;
    }
  }
  const message = 'В диагностическом доступе это действие недоступно';
  if (config.method !== 'get') toast.info(message, { id: 'diagnostic-read-only' });
  throw new Error(message);
}
