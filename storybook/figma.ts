export const figmaFile = 'https://www.figma.com/design/ahJF58VQ2KGwDC0vyB6cOm/SVOD-Components';
export const figmaMapUrl = figmaFile + '?node-id=156-25';
const serviceFile = 'https://www.figma.com/design/yVoUXpjNKwi4srpF3wqTHx/СВОД-Сервис';
const dnsFile = 'https://www.figma.com/design/GXLbnnI1UhC0M7hPtR0XZz/UFO-DNSUI-Web-Library';

type FigmaNode = readonly [id: string, name: string, file?: string];

// Stable Storybook IDs linked to master sets, specific variants and documentation pages in the component library.
export const figmaNodes: Readonly<Record<string, readonly FigmaNode[]>> = {
  'layout-homebanner--default': [
    ['569:40', 'HomeBanner · Главная в тёмной теме', serviceFile],
    ['569:1056', 'HomeBanner · Главная в светлой теме', serviceFile],
    ['569:2', 'Главная · Основные состояния на ПК', serviceFile],
  ],
  'form-researchsearchfield--default': [
    ['201:1575', 'ResearchSearchField · Size, Background, State'],
    ['588:55', 'Каталог тестов · Поиск по названию', serviceFile],
    ['589:13318', 'Каталог тестов · Фокус в поиске', serviceFile],
  ],
  'form-formpagenavigation--default': [
    ['186:60', 'Страницы опроса в конструкторе · Dark'],
    ['618:4150', 'Страница опроса · Управление страницами', serviceFile],
  ],
  'navigation-surveyssidebar--default': [['202:402', 'SurveysSidebar · isOpen']],
  'layout-contentblock--default': [
    ['172:3', 'ContentBlock · Основной блок'],
    ['172:4', 'ContentBlockHeader · Шапка'],
    ['172:5', 'ContentBlockBody · Содержимое'],
  ],
  'layout-contentblock--editor': [['173:26', 'ContentBlock · Редактор опроса']],
  'layout-contentblock--with-tabs': [['175:609', 'Конструктор · С вкладками']],
  'layout-contentblock--without-tabs': [['176:868', 'Конструктор · Без вкладок']],
  'layout-surveybuilderheader--create': [
    ['166:25', 'Шапка конструктора · Создание'],
    ['166:195', 'SurveyBuilderHeader · Режим'],
    ['622:22884', 'Страница опроса · Создание', serviceFile],
  ],
  'layout-surveybuilderheader--read': [
    ['166:84', 'Шапка конструктора · Чтение'],
    ['618:708', 'Страница опроса · Чтение', serviceFile],
  ],
  'layout-surveybuilderheader--edit': [
    ['166:145', 'Шапка конструктора · Редактирование'],
    ['618:3254', 'Страница опроса · Редактирование', serviceFile],
  ],
  'form-messageinput--default': [['36561:159404', 'Message input', dnsFile]],
  'actions-aibutton--default': [['36:1068', 'AiButton · Size, State'], ['37:969', 'AiButton · компоненты и спецификация']],
  'actions-button--default': [['1:4352', 'Button · Type, Size, State, isToggled'], ['18:125', 'DNS · Secondary (gray) · M', dnsFile]],
  'actions-button--toggled': [['214:3897', 'Button · Filled · M · isToggled']],
  'actions-button--floating': [['105:104', 'Button · Floating · S']],
  'actions-link--default': [['1:4904', 'Link · Size, State']],
  'actions-iconbutton--default': [['1:5088', 'IconButton · Type, Size, State, isToggled'], ['15846:1904', 'DNS · Icon button · Secondary (gray) · M', dnsFile]],
  'actions-iconbutton--toggled': [['214:4305', 'IconButton · Filled · M · isToggled']],
  'actions-iconbutton--floating': [['105:743', 'IconButton · Floating · S']],
  'layout-researchrow--default': [
    ['74:117', 'ResearchRow · State'],
    ['588:75', 'Каталог тестов · Строка с проектом', serviceFile],
    ['589:12132', 'Каталог тестов · Наведение на строку', serviceFile],
    ['589:12936', 'Каталог тестов · Нажатие на строку', serviceFile],
  ],
  'navigation-sidebarnavitem--default': [['104:65', 'SidebarNavItem · State'], ['104:66', 'Боковая панель · светлая и тёмная темы']],
  'layout-sidebarlimits--default': [['97:34', 'SidebarLimits · Usage'], ['97:87', 'SidebarLimits · светлая и тёмная темы'], ['97:176', 'SidebarLimits · 90 % · тёмная тема']],
  'information-researchstatus--default': [['76:1042', 'ResearchStatus · Status']],
  'form-checkbox--default': [['1:5323', 'Checkbox · Value, State'], ['37:1058', 'Checkbox · компоненты и спецификация']],
  'form-input--default': [['1:5167', 'Input · State, Background, Size'], ['37:1091', 'Input · компоненты и спецификация'], ['20:448', 'DNS · Input field · Gray · M', dnsFile]],
  'form-phoneinput--default': [['1:5200', 'PhoneInput · State, Background, Size'], ['37:1132', 'PhoneInput · компоненты и спецификация']],
  'form-radiobutton--default': [['1:5381', 'RadioButton · Value, State'], ['37:1167', 'RadioButton · компоненты и спецификация']],
  'form-select--default': [['1:5271', 'Select · State, Background, Size'], ['37:1239', 'Select · компоненты и спецификация']],
  'form-select--open': [['60:292', 'Select · Open · Gray']],
  'form-select--filters': [['523:675', 'Тесты · панель поиска и фильтров', serviceFile]],
  'form-fieldblock--answer-transitions': [
    ['539:1824', 'Показ вопроса и переход', serviceFile],
    ['532:25', 'Условия показа · все состояния', serviceFile],
  ],
  'form-fieldblock--first-question': [
    ['539:580', 'Первый вопрос', serviceFile],
    ['539:6051', 'Первый вопрос · телефон', serviceFile],
  ],
  'form-fieldblock--duplicate-transitions': [['539:4467', 'Одинаковые условия перехода', serviceFile]],
  'form-fieldblock--combined-conditions': [['539:3784', 'Составное правило · доступные ответы', serviceFile]],
  'form-switch--default': [['1:5419', 'Switch · Value, State'], ['37:1286', 'Switch · компоненты и спецификация']],
  'form-textarea--default': [['1:5233', 'Textarea · State, Background, Size'], ['37:1321', 'Textarea · компоненты и спецификация']],
  'form-toolpanel--default': [
    ['36:1324', 'ToolPanel · Layout, Search background'],
    ['37:1360', 'ToolPanel · компоненты и спецификация'],
    ['618:4028', 'Страница опроса · Библиотека полей', serviceFile],
  ],
  'iconography-icons--default': [['37:1635', 'Icons · компоненты и спецификация']],
  'images-avatar--default': [['1:5837', 'Avatar · Shape, Type'], ['37:1849', 'Avatar · компоненты и спецификация']],
  'information-alert--default': [['1:5860', 'Alert · State'], ['37:1878', 'Alert · компоненты и спецификация']],
  'information-badge--default': [['1:5846', 'Badge · Type'], ['37:1921', 'Badge · компоненты и спецификация']],
  'information-tag--default': [['115:175', 'Tag · Tone, Size, Behavior'], ['115:176', 'Tag · светлая и тёмная темы']],
  'information-dotbadge--default': [['65:59', 'Dot Badge · слот и индикатор']],
  'information-skeleton--default': [['1:5929', 'Skeleton · State'], ['37:1950', 'Skeleton · компоненты и спецификация']],
  'information-snackbar--default': [['1:5896', 'Snackbar · State'], ['37:1977', 'Snackbar · компоненты и спецификация']],
  'layout-card--default': [['1:5934', 'Card · State'], ['37:2012', 'Card · компоненты и спецификация']],
  'layout-separator--default': [['1:5942', 'Separator · Type'], ['37:2047', 'Separator · компоненты и спецификация']],
  'navigation-apptabs--default': [['1:5987', 'AppTabs · Style, State, Size'], ['37:2074', 'AppTabs · компоненты и спецификация']],
  'navigation-menu--default': [['1:6266', 'Menu · State'], ['37:2123', 'Menu · компоненты и спецификация']],
  'navigation-pagetabs--default': [['1:6097', 'PageTabs · Style, State, Size'], ['37:2158', 'PageTabs · компоненты и спецификация']],
  'navigation-pagination--default': [
    ['1:6199', 'Pagination · State'],
    ['37:2205', 'Pagination · компоненты и спецификация'],
    ['589:11141', 'Каталог тестов · Первая страница', serviceFile],
  ],
  'navigation-tabs--default': [['1:5949', 'Tabs · варианты'], ['37:2262', 'Tabs · спецификация']],
  'navigation-tabs--compact': [['1:5462', 'Tabs · Compact']],
  'navigation-tabs--month': [['1:5462', 'Tabs · Compact · First']],
  'navigation-tabs--year': [['1:5470', 'Tabs · Compact · Second']],
  'components-layout--sidebar': [['84:28', 'AccountMenuTrigger · Default · Expanded'], ['87:74', 'Avatar · RoundedSquare']],
  'components-layout--collapsed-sidebar': [['84:72', 'AccountMenuTrigger · Default · Collapsed'], ['87:74', 'Avatar · RoundedSquare']],
  'components-layout--account': [['93:90', 'AccountMenuTrigger · Ghost · Expanded']],
  'components-layout--account-triggers': [['84:84', 'AccountMenuTrigger · Variant, Layout, State']],
  'overlays-alertdialog--default': [['1:6383', 'AlertDialog · State'], ['37:2305', 'AlertDialog · компоненты и спецификация']],
  'overlays-appmodal--default': [['1:6351', 'AppModal · State'], ['37:2366', 'AppModal · компоненты и спецификация']],
  'overlays-bottomsheet--default': [['1:6399', 'BottomSheet · State'], ['37:2437', 'BottomSheet · компоненты и спецификация']],
  'overlays-modal--default': [['1:6333', 'Modal · State'], ['37:892', 'Modal · компоненты и спецификация']],
  'overlays-popconfirm--default': [['1:6421', 'Popconfirm · State'], ['37:2466', 'Popconfirm · компоненты и спецификация']],
  'overlays-popover--default': [['1:6457', 'Popover · State'], ['37:2495', 'Popover · компоненты и спецификация']],
  'overlays-tooltip--default': [['1:6470', 'Tooltip · State'], ['37:2524', 'Tooltip · компоненты и спецификация']],
};

export function figmaDesignsFor(storyId: string) {
  return (figmaNodes[storyId] ?? []).map(([id, name, file = figmaFile]) => ({
    type: 'figma' as const,
    name,
    url: file + '?node-id=' + id.replace(':', '-'),
  }));
}
