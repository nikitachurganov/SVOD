import { useState } from 'react';
import type { Location } from 'react-router-dom';
import { getSurveyExample } from '../../shared/data/surveyExamples';
import { SURVEY_RESOURCES } from '../../shared/data/surveyResources';
import { researchRoute, researchViewPath, type ResearchLocationState } from '../../shared/utils/researchNavigation';

export type AppBreadcrumbItem = {
  title: string;
  path?: string;
  state?: ResearchLocationState;
};

const home = { title: 'Главная', path: '/surveys' };
const projects = { title: 'Проекты', path: '/surveys/projects' };
const studies = { title: 'Тесты', path: '/surveys/studies' };
const examples = { title: 'Примеры отчётов', path: '/surveys/examples' };
const projectPath = /^\/surveys\/projects\/[^/]+$/;

const ACCOUNT_SECTIONS: Record<string, { title: string; tabs?: Record<string, string> }> = {
  '/settings': { title: 'Настройки', tabs: { team: 'Команда', plans: 'Тарифы', integrations: 'Интеграции' } },
  '/participants': { title: 'Участники', tabs: { requests: 'Заявки на вступление', invitations: 'Приглашения' } },
  '/admin': { title: 'Администрирование', tabs: { requests: 'Заявки на тариф', stats: 'Сводка' } },
  '/plans': { title: 'Тарифы' },
};

export const getBreadcrumbsForPath = (
  location: Pick<Location, 'pathname' | 'search' | 'state'>,
  entityTitle?: string | null,
  entityParent?: AppBreadcrumbItem | null,
  classic = false,
  profileOrigin: AppBreadcrumbItem = home,
): AppBreadcrumbItem[] => {
  const pathname = location.pathname.replace(/\/$/, '') || '/';
  if (pathname === '/' || pathname === home.path) return [];
  if (pathname === '/profile') return [profileOrigin, { title: 'Профиль' }];

  const accountSection = ACCOUNT_SECTIONS[pathname];
  if (accountSection) {
    const tab = new URLSearchParams(location.search).get('tab');
    const label = tab && accountSection.tabs && Object.hasOwn(accountSection.tabs, tab) ? accountSection.tabs[tab] : undefined;
    return label
      ? [home, { title: accountSection.title, path: pathname }, { title: label }]
      : [home, { title: accountSection.title }];
  }

  if (pathname === studies.path) return [home, { title: studies.title }];
  if (pathname === projects.path) return [home, { title: projects.title }];
  if (pathname === examples.path) return [home, { title: examples.title }];
  if (pathname.startsWith('/surveys/screens/')) {
    return [home, { title: 'Тесты', path: '/surveys/studies' }, { title: 'Экраны' }];
  }
  if (pathname === '/surveys/templates') return [home, { title: 'Шаблоны опросов' }];
  if (pathname === '/surveys/new' || pathname === '/surveys/new/survey' || pathname === '/surveys/new/screens') {
    const project = new URLSearchParams(location.search).get('project');
    const parents = project
      ? [home, ...(classic ? [] : [projects]), { title: 'Проект', path: `/surveys/projects/${encodeURIComponent(project)}` }]
      : [home];
    if (pathname === '/surveys/new') return [...parents, { title: 'Новый тест' }];
    const query = pathname.endsWith('/survey') ? location.search : project ? '?' + new URLSearchParams({ project }) : '';
    return [...parents, { title: 'Новый тест', path: '/surveys/new' + query }, { title: pathname.endsWith('/screens') ? 'Экраны' : 'Опрос' }];
  }

  const exampleMatch = pathname.match(/^\/surveys\/examples\/([^/]+)$/);
  if (exampleMatch) return [home, examples, { title: getSurveyExample(exampleMatch[1])?.title ?? 'Пример отчёта' }];
  if (pathname.startsWith('/surveys/resources/')) {
    return [home, { title: SURVEY_RESOURCES.find((item) => pathname === `/surveys/resources/${item.slug}`)?.title ?? 'Материал' }];
  }

  const projectSection = classic ? [] : [projects];
  if (projectPath.test(pathname)) {
    return [home, ...projectSection, { title: entityTitle?.trim() || 'Проект' }];
  }

  const projectTrail = entityParent ? [...projectSection, entityParent] : [];
  if (pathname === '/surveys/create' || pathname.startsWith('/surveys/from-demo/')) {
    return [home, ...projectTrail, { title: 'Создание опроса' }];
  }

  const [, , id, segment] = pathname.split('/');
  if (!pathname.startsWith('/surveys/') || !id) return [home];

  const state = location.state as ResearchLocationState | null;
  const source = state?.researchList;
  const sourcePath = source?.pathname.replace(/\/$/, '');
  let parents = projectTrail;
  if (source && sourcePath === studies.path && !classic) {
    parents = [{ ...studies, path: studies.path + source.search }];
  } else if (source && sourcePath && projectPath.test(sourcePath)) {
    parents = [
      ...projectSection,
      {
        title: source.title || (entityParent?.path === sourcePath ? entityParent.title : 'Проект'),
        path: sourcePath + source.search,
      },
    ];
  } else if (sourcePath === home.path) {
    parents = [];
  }

  const title = entityTitle?.trim() || (state?.surveyPreview?.id === id ? state.surveyPreview.name : 'Тест');
  const survey = { title, path: researchViewPath(id, 'form'), state: state ?? undefined };
  const trail = [home, ...parents];
  if (segment === 'edit') return [...trail, survey, { title: 'Редактирование' }];

  const route = researchRoute(pathname);
  if (route.known && route.responseId) return [...trail, survey, { title: 'Ответ' }];
  return [...trail, { title }];
};

/** Remember the last page outside the profile, including its filters and survey navigation state. */
export function useAppBreadcrumbs(
  location: Location,
  entityTitle: string | null,
  entityParent: AppBreadcrumbItem | null,
  classic: boolean,
) {
  const [origin, setOrigin] = useState<AppBreadcrumbItem>(home);
  const items = getBreadcrumbsForPath(location, entityTitle, entityParent, classic, origin);
  if (!/^\/profile\/?$/.test(location.pathname)) {
    const title = items.at(-1)?.title ?? home.title;
    const path = location.pathname + location.search + location.hash;
    if (origin.path !== path || origin.title !== title || origin.state !== location.state) {
      setOrigin({ title, path, state: location.state });
    }
  }
  return items;
}
