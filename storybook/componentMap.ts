import { figmaVariants } from './figmaVariants.ts';

type Binding = readonly [component: string, usage: string, library?: string];

// Keys are stable CSF IDs. A story or node can refine the family binding.
const bindings: Record<string, Binding> = {
  'profile-analytics': ['AnalyticsExclusion', 'internal разрешает изменение настройки. В истории initial и change имитируют состояние браузера без записи cookie.'],
  'form-researchsearchfield': ['ResearchSearchField', 'size, background, value, onChange, clearable. Для отключения используйте fieldset disabled.'],
  'navigation-surveyssidebar': ['SurveysSidebar', 'isCollapsed и onToggleCollapse управляют шириной панели.'],
  'layout-contentblock': ['ContentBlock', 'Шапку поместите в ContentBlockHeader, прокручиваемое содержимое — в ContentBlockBody.'],
  '172:4': ['ContentBlockHeader', 'Слот «Шапка» с высотой по содержимому.'],
  '172:5': ['ContentBlockBody', 'Слот «Содержимое» занимает оставшуюся высоту блока.'],
  'layout-surveybuilderheader': ['SurveyBuilderHeader', 'mode="create" | "read" | "edit". В режиме чтения доступные действия задают onEdit, onShare и onPreview.'],
  'actions-button': ['AppButton', 'type, size, icon, iconPlacement, disabled, loading. Текст передайте в children.'],
  'actions-button--floating': ['AppButton', 'type="floating" size="small"'],
  'actions-iconbutton': ['IconButton', 'variant, size (xs / compact / sm / md / lg), aria-label. Иконка в children.'],
  'actions-iconbutton--floating': ['IconButton', 'variant="floating" size="sm"'],
  'actions-aibutton': ['AiButton', 'size, loading, disabled, aria-pressed'],
  'actions-link': ['AppButton', 'type="link", href, size'],
  'form-formfillrenderer': ['FormFillRenderer', 'Страница ответов с обычным или Formily-рендерером. Заголовок и описание задаются в полях страницы.'],
  'form-formfillrenderer--privacy-consent': ['PublicFormConsent', 'Публичная форма показывает согласие перед отправкой. Ссылка на политику открывается отдельно.'],
  'form-formfillrenderer--rating-slider': ['RatingInput', 'Тип rating с config.ratingVariant="slider". Границы, шаг и отображение значения задаёт config.'],
  'form-inputnumber': ['InputNumber', 'size, value, min, max, precision, controls, suffix. В форме респондента используйте controls="buttons" и onRawChange для точной передачи введённых чисел.'],
  'form-input': ['Input', 'size, background, placeholder, disabled, aria-invalid. Подпись через FieldLabel и htmlFor.'],
  'form-phoneinput': ['PhoneInput', 'size, background, value, onChange, status="error"'],
  'form-textarea': ['AutoGrowInput', 'multiline, background, size, value, onChange. Для фиксированного числа строк задайте fixedRows.'],
  'form-select': ['Select', 'size, background и aria-invalid задайте на SelectTrigger. Внутри SelectContent используйте SelectItem.'],
  'form-select--open': ['Select', 'defaultOpen, SelectTrigger с background="gray", SelectContent с position="popper"'],
  'form-select--filters': ['StudiesFilters', 'filters, projects, onChange, size'],
  'form-fieldblock': ['FieldBlock', 'Условия показа и переходы вопроса в контексте SurveyLogicContext.'],
  'form-formpagenavigation': ['FormPageNavigation', 'Выбор, переименование и сортировка страниц в конструкторе и боковой панели.'],
  'form-messageinput': ['MessageInput', 'Поле отправки сообщения с вложениями.'],
  'form-controls': ['Form', 'Валидация, выбор вариантов и формат значений обычной формы и Formily.'],
  'form-datepicker': ['DatePicker', 'value, onChange, format, background, size, disabled, status'],
  'form-timepicker': ['TimePicker', 'value, onChange, format, background, size, disabled, status'],
  'form-daterangepicker': ['DateRangePicker', 'value, onChange, format, background, size, disabled, status'],
  'form-checkbox': ['Checkbox', 'checked, indeterminate, disabled'],
  'form-radiobutton': ['Radio', 'Radio.Group с options, value, onChange'],
  'form-switch': ['Switch', 'checked, onChange, disabled'],
  'form-toolpanel': ['ToolPanel', 'searchBackground, isCompact, allowTextBlock'],
  'navigation-tabs': ['Tabs', 'variant="plate", size, options, value, onValueChange. Для панелей используйте TabsContent.'],
  'navigation-tabs--compact': ['Tabs', 'variant="compact" size="small", options'],
  'navigation-tabs--month': ['Tabs', 'variant="compact" size="small" value="month"'],
  'navigation-tabs--year': ['Tabs', 'variant="compact" size="small" value="year"'],
  'navigation-apptabs': ['AppTabs', 'items, activeKey, onChange, size, variant="plate" или "line"'],
  'navigation-pagetabs': ['PageTabs', 'tabs, value, onChange, size. Для линии задайте underlined.'],
  'navigation-menu': ['Menu', 'trigger, DropdownMenuItem, DropdownMenuSeparator'],
  'navigation-pagination': ['Pagination', 'PaginationContent, PaginationItem, PaginationLink'],
  'navigation-sidebarnavitem': ['SidebarNavItem', 'label, icon, to, active, collapsed'],
  'iconography-icons': ['Иконки', 'Импортируйте нужную иконку по имени. Заполненные варианты есть в истории Filled.', 'lucide-react'],
  'images-avatar': ['UserAvatar', 'name, picture, shape, label'],
  'information-alert': ['AppAlert', 'type, title, description, showIcon, closable'],
  'information-badge': ['Badge', 'Текстовая метка.'],
  'information-dotbadge': ['DotBadge', 'Индикатор поверх содержимого.'],
  'information-researchstatus': ['ResearchStatus', 'Статус теста.'],
  'information-skeleton': ['Skeleton', 'Заглушка на время загрузки.'],
  'information-snackbar': ['Toaster', 'Контейнер уже есть в приложении. Вызывайте useNotifications().'],
  'information-tag': ['Tag', 'tone, size (sm / md / lg), interactive'],
  'layout-card': ['Card', 'CardHeader, CardContent, CardFooter'],
  'layout-resourcecards': ['ResourceCards', 'Карточки главной страницы. Ширина контейнера определяет число колонок.'],
  'layout-screens--templates': ['TemplateGrid', 'select открывает выбранный сценарий. busy блокирует повторное создание черновика.'],
  'layout-homebanner': ['HomeBanner', 'greeting задаёт текст приветствия над списком тестов.'],
  'layout-testtypepicker--quick-start': ['QuickTestTypes', 'Четыре типа тестов и кнопка «Новый тест» на главной.'],
  'layout-researchrow': ['ResearchRow', 'name, to, status, author, actions'],
  'layout-separator': ['Separator', 'Разделитель содержимого.'],
  'layout-sidebarlimits': ['SidebarLimitsCard', 'plan, rows, collapsed'],
  'components-layout': ['AccountMenuTrigger', 'Кнопка меню аккаунта.'],
  '87:74': ['UserAvatar', 'shape="rounded-square"'],
  'overlays-alertdialog': ['AlertDialog', 'AlertDialogContent, AlertDialogAction, AlertDialogCancel'],
  'overlays-appmodal': ['AppModal', 'Модальное окно приложения.'],
  'overlays-bottomsheet': ['BottomSheetContent', 'Поместите внутрь Dialog и передайте close.'],
  'overlays-modal': ['Dialog', 'DialogTrigger, DialogContent, DialogTitle'],
  'overlays-popconfirm': ['AppPopconfirm', 'title, okText, cancelText, onConfirm'],
  'overlays-popover': ['Popover', 'PopoverTrigger, PopoverContent'],
  'overlays-tooltip': ['Tooltip', 'TooltipProvider, TooltipTrigger, TooltipContent'],
};

type Sources = Record<string, { sources: string[] }>;
type Nodes = Readonly<Record<string, readonly (readonly [string, string, string?])[]>>;

const sizes: Record<string, string> = { S: 'small', M: 'middle', L: 'large' };
const shortSizes: Record<string, string> = { XS: 'xs', Compact: 'compact', S: 'sm', M: 'md', L: 'lg' };
type Props = Record<string, string | boolean>;

// Keep presentation-only states (hover, focus) out of production JSX.
function propsFor(name: string, p: Record<string, string>) {
  const props: Props = {};
  const args: Props = {};
  const state = p.State;
  if (name === 'SurveyBuilderHeader') {
    const modes: Record<string, string> = { Создание: 'create', Чтение: 'read', Редактирование: 'edit' };
    props.mode = args.mode = modes[p.Режим];
  }
  if (p.Size) props.size = ['IconButton', 'Tag'].includes(name) ? shortSizes[p.Size] : sizes[p.Size];
  if (p.Background) props.background = p.Background.toLowerCase();
  if (name === 'Button') props.type = p.Type.toLowerCase();
  if (p.isToggled === 'true') {
    props['aria-pressed'] = true;
    args.isToggled = true;
  }
  if (name === 'Link') props.type = 'link';
  if (name === 'IconButton' || name === 'Badge') props.variant = p.Type.toLowerCase();
  if (name === 'Tag') {
    props.tone = p.Tone.toLowerCase();
    props.interactive = p.Behavior === 'Interactive';
  }
  if (name === 'Textarea') props.multiline = true;
  if (name === 'Tabs' || name === 'AppTabs') props.variant = p.Style.toLowerCase();
  if (name === 'PageTabs') props.underlined = p.Style === 'Line';
  if (name === 'AppTabs' || name === 'PageTabs') {
    args.presentation = p.Style.toLowerCase();
    args.selected = state === 'Second' ? 'form' : 'overview';
  }
  if (name === 'Tabs') args.selected = p.Style === 'Compact'
    ? (state === 'Second' ? 'active' : 'all') : (state === 'Second' ? 'responses' : 'form');
  if (name === 'ToolPanel') {
    props.isCompact = p.Layout === 'Compact';
    props.searchBackground = p['Search background'].toLowerCase();
  }
  if (name === 'Avatar') props.shape = p.Shape === 'Circle' ? 'circle' : 'rounded-square';
  if (name === 'ResearchStatus') props.status = p.Status.toLowerCase();
  if (name === 'Checkbox') props.indeterminate = p.Value === 'Indeterminate';
  if (name === 'Checkbox' || name === 'Switch') props.checked = ['Checked', 'On'].includes(p.Value);
  if (name === 'SurveysSidebar') props.isCollapsed = args.isCollapsed = p.isOpen === 'false';
  if (name === 'ResearchSearchField') {
    props.size = shortSizes[p.Size];
    props.clearable = true;
    if (state === 'Disabled') args.disabled = true;
  } else if (state === 'Disabled') props.disabled = true;
  if (state === 'Loading' && ['AiButton', 'Button', 'IconButton'].includes(name)) props.loading = true;
  if (name === 'AiButton' && state === 'Active') props['aria-pressed'] = true;
  if (p.Background && state === 'Error') {
    if (name === 'PhoneInput' || name.endsWith('Picker')) props.status = 'error';
    else props['aria-invalid'] = true;
    if (name === 'Textarea' || name === 'Select') args.invalid = true;
  }
  if (name === 'Textarea' && state === 'Required') props.required = true;
  if (name.endsWith('Picker') && state === 'Open') args.defaultOpen = true;
  if (name === 'Select' && state === 'Open') args.initialOpen = true;
  if (p.Background && state === 'Filled') args.filled = true;
  if (['Button', 'IconButton', 'Link'].includes(name)) args.state = state.toLowerCase();
  if (name === 'ResearchRow') args.state = state.toLowerCase().replace(' ', '-');
  for (const key of ['size', 'background', 'tone', 'interactive', 'isCompact', 'searchBackground', 'required', 'status', 'shape']) {
    if (key in props) args[key] = props[key];
  }
  if (name === 'Button') args.type = props.type;
  if (name === 'IconButton' || name === 'Badge') args.variant = props.variant;
  if (name === 'Input' && state === 'Error') args['aria-invalid'] = true;
  if (props.disabled && !args.state) args.disabled = true;
  if (name === 'AiButton' && props.loading) args.loading = true;
  if (name === 'AiButton' && state === 'Active') args['aria-pressed'] = true;
  return { props, args };
}

function variantsFor(nodeId: string, file: string, storyId: string) {
  const set = figmaVariants[nodeId];
  if (!set) return [];
  return set.rows.map(([id, ...values]) => {
    const properties = Object.fromEntries(set.props.map((key, index) => [key, values[index]]));
    const { props, args } = propsFor(set.name, properties);
    const controls = Object.entries(args).map(([key, value]) => key + ':' + (typeof value === 'boolean' ? '!' : '') + value);
    return {
      nodeId: id, url: file + '?node-id=' + id.replace(':', '-'),
      name: [set.name, ...values].join(' · '), properties, props, args,
      propsTarget: set.name === 'Select' ? 'SelectTrigger' : undefined,
      storyPath: '?path=/story/' + storyId + (controls.length ? '&args=' + controls.join(';') : ''),
    };
  });
}

export function buildComponentMap(
  nodes: Nodes, defaultFile: string, stories: Sources, components: { component: string; source: string }[],
) {
  return Object.entries(nodes).flatMap(([storyId, links]) => links.map(([nodeId, name, file = defaultFile]) => {
    const binding = (file === defaultFile && bindings[nodeId]) || bindings[storyId] || bindings[storyId.split('--')[0]];
    if (!binding || !stories[storyId]) throw new Error('Проверьте связь Figma с историей ' + storyId);
    const [component, usage, library] = binding;
    const matches = components.filter(item => item.component === component && stories[storyId].sources.includes(item.source));
    if (!library && matches.length !== 1) throw new Error(storyId + ' — проверьте экспорт ' + component);
    const source = library ?? matches[0].source;
    const url = file + '?node-id=' + nodeId.replace(':', '-');
    const set = file === defaultFile ? figmaVariants[nodeId] : undefined;
    return {
      nodeId, name, url, storyId, component, source, usage,
      pageId: set?.pageId, componentSetKey: set?.key,
      variants: set ? variantsFor(nodeId, file, storyId) : [],
    };
  }));
}
