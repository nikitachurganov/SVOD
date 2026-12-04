import { getSurveyExample } from '../../shared/data/surveyExamples';
import { SURVEY_RESOURCES } from '../../shared/data/surveyResources';

export type AppBreadcrumbItem = {
  title: string;
  path?: string;
};

const LOADING_TITLE = 'Загрузка...';

const SURVEYS_ROOT_CRUMB: AppBreadcrumbItem = { title: 'Опросы', path: '/surveys' };

const STANDALONE_HOME_CRUMB: AppBreadcrumbItem = { title: 'Главная', path: '/surveys' };

/**
 * Standalone surveys service: the header brand already says «Опросы», so the home page has no trail
 * at all, and every other page starts it with «Главная».
 */
export const withStandaloneRoot = (items: AppBreadcrumbItem[] | null): AppBreadcrumbItem[] => {
  if (!items || items.length === 0) return [];
  if (items[0].path === SURVEYS_ROOT_CRUMB.path) {
    // The surveys list is the home page: its crumb is «Главная», alone it is not worth showing
    return items.length === 1 ? [] : [STANDALONE_HOME_CRUMB, ...items.slice(1)];
  }
  return [STANDALONE_HOME_CRUMB, ...items];
};

/** Team pages: participants and settings */
export const getTeamBreadcrumbs = (pathname: string): AppBreadcrumbItem[] | null => {
  if (pathname === '/participants') return [{ title: 'Участники' }];
  if (pathname === '/settings') return [{ title: 'Настройки' }];
  return null;
};

export const getBreadcrumbsForPath = (
  pathname: string,
  entityTitle?: string | null,
  entityParent?: AppBreadcrumbItem | null,
): AppBreadcrumbItem[] | null => {
  if (pathname === '/profile') {
    return [{ title: 'Профиль' }];
  }

  if (pathname === '/plans') {
    return [{ title: 'Тарифы' }];
  }

  if (pathname === '/admin') {
    return [{ title: 'Администрирование' }];
  }

  const surveysRoot: AppBreadcrumbItem = { title: 'Опросы', path: '/surveys' };
  const sectionTitles: Record<string, string> = {
    '/surveys/studies': 'Исследования',
    '/surveys/projects': 'Проекты',
    '/surveys/templates': 'Готовые анкеты',
  };
  if (sectionTitles[pathname]) return [surveysRoot, { title: sectionTitles[pathname] }];
  if (pathname === '/surveys/examples') return [surveysRoot, { title: 'Примеры отчётов' }];
  const exampleMatch = pathname.match(/^\/surveys\/examples\/([^/]+)$/);
  if (exampleMatch) {
    return [surveysRoot, { title: 'Примеры отчётов', path: '/surveys/examples' }, { title: getSurveyExample(exampleMatch[1])?.title ?? 'Пример не найден' }];
  }
  if (pathname.startsWith('/surveys/resources/')) {
    return [surveysRoot, { title: SURVEY_RESOURCES.find((item) => pathname === `/surveys/resources/${item.slug}`)?.title ?? 'Материал не найден' }];
  }
  // Survey pages know their project; without it the crumb is simply left out
  const projectCrumb: AppBreadcrumbItem[] = entityParent ? [entityParent] : [];

  if (/^\/surveys\/projects\/[^/]+$/.test(pathname)) {
    return [surveysRoot, { title: 'Проекты', path: '/surveys/projects' }, { title: entityTitle?.trim() || LOADING_TITLE }];
  }

  if (pathname === '/surveys/create') {
    return [surveysRoot, ...projectCrumb, { title: 'Создание опроса' }];
  }

  const surveyEditMatch = pathname.match(/^\/surveys\/([^/]+)\/edit$/);
  if (surveyEditMatch) {
    return [
      surveysRoot,
      ...projectCrumb,
      { title: entityTitle?.trim() || LOADING_TITLE, path: `/surveys/${surveyEditMatch[1]}` },
      { title: 'Редактирование' },
    ];
  }

  const surveyDetailMatch = pathname.match(
    /^\/surveys\/([^/]+)(?:\/(?:form|publication|analytics|responses(?:\/[^/]+)?|results(?:\/(?:overview|questions|insights|responses(?:\/[^/]+)?))?))?$/,
  );
  if (surveyDetailMatch && surveyDetailMatch[1] !== 'create') {
    return [surveysRoot, ...projectCrumb, { title: entityTitle?.trim() || LOADING_TITLE }];
  }

  return null;
};
