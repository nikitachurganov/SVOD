export const figmaFile = 'https://www.figma.com/design/ahJF58VQ2KGwDC0vyB6cOm/SVOD-Components';

type FigmaNode = readonly [id: string, name: string, file?: string];

// Stable Storybook IDs linked to documentation pages in the component library.
export const figmaNodes: Readonly<Record<string, readonly FigmaNode[]>> = {
  'form-messageinput--default': [['36561:159404', 'Message input', 'https://www.figma.com/design/GXLbnnI1UhC0M7hPtR0XZz/UFO-DNSUI-Web-Library']],
  'actions-aibutton--default': [['37:969', 'AiButton · компоненты и спецификация']],
  'actions-button--default': [['1:4352', 'Button · Type, Size, State']],
  'actions-button--floating': [['105:104', 'Button · Floating · S']],
  'actions-link--default': [['1:4904', 'Link · Size, State']],
  'actions-iconbutton--default': [['1:5088', 'IconButton · Type, Size, State']],
  'actions-iconbutton--floating': [['105:743', 'IconButton · Floating · S']],
  'layout-researchrow--default': [['74:117', 'ResearchRow · State']],
  'navigation-sidebarnavitem--default': [['104:65', 'SidebarNavItem · State'], ['104:66', 'Боковая панель · светлая и тёмная темы']],
  'layout-sidebarlimits--default': [['97:34', 'SidebarLimits · Usage'], ['97:87', 'SidebarLimits · светлая и тёмная темы'], ['97:176', 'SidebarLimits · 90 % · тёмная тема']],
  'information-researchstatus--default': [['76:1042', 'ResearchStatus · Status']],
  'form-checkbox--default': [['37:1058', 'Checkbox · компоненты и спецификация']],
  'form-input--default': [['37:1091', 'Input · компоненты и спецификация']],
  'form-phoneinput--default': [['37:1132', 'PhoneInput · компоненты и спецификация']],
  'form-radiobutton--default': [['37:1167', 'RadioButton · компоненты и спецификация']],
  'form-select--default': [['37:1239', 'Select · компоненты и спецификация']],
  'form-switch--default': [['37:1286', 'Switch · компоненты и спецификация']],
  'form-textarea--default': [['37:1321', 'Textarea · компоненты и спецификация']],
  'form-toolpanel--default': [['37:1360', 'ToolPanel · компоненты и спецификация']],
  'iconography-icons--default': [['37:1635', 'Icons · компоненты и спецификация']],
  'images-avatar--default': [['37:1849', 'Avatar · компоненты и спецификация']],
  'information-alert--default': [['37:1878', 'Alert · компоненты и спецификация']],
  'information-badge--default': [['37:1921', 'Badge · компоненты и спецификация']],
  'information-tag--default': [['115:175', 'Tag · Tone, Size, Behavior'], ['115:176', 'Tag · светлая и тёмная темы']],
  'information-dotbadge--default': [['65:59', 'Dot Badge · слот и индикатор']],
  'information-skeleton--default': [['37:1950', 'Skeleton · компоненты и спецификация']],
  'information-snackbar--default': [['37:1977', 'Snackbar · компоненты и спецификация']],
  'layout-card--default': [['37:2012', 'Card · компоненты и спецификация']],
  'layout-separator--default': [['37:2047', 'Separator · компоненты и спецификация']],
  'navigation-apptabs--default': [['37:2074', 'AppTabs · компоненты и спецификация']],
  'navigation-menu--default': [['37:2123', 'Menu · компоненты и спецификация']],
  'navigation-pagetabs--default': [['37:2158', 'PageTabs · компоненты и спецификация']],
  'navigation-pagination--default': [['37:2205', 'Pagination · компоненты и спецификация']],
  'navigation-tabs--default': [['1:5949', 'Tabs · варианты'], ['37:2262', 'Tabs · спецификация']],
  'navigation-tabs--compact': [['1:5462', 'Tabs · Compact']],
  'navigation-tabs--month': [['1:5462', 'Tabs · Compact · First']],
  'navigation-tabs--year': [['1:5470', 'Tabs · Compact · Second']],
  'components-layout--sidebar': [['84:28', 'AccountMenuTrigger · Default · Expanded'], ['87:74', 'Avatar · RoundedSquare']],
  'components-layout--collapsed-sidebar': [['84:72', 'AccountMenuTrigger · Default · Collapsed'], ['87:74', 'Avatar · RoundedSquare']],
  'components-layout--account': [['93:90', 'AccountMenuTrigger · Ghost · Expanded']],
  'components-layout--account-triggers': [['84:84', 'AccountMenuTrigger · Variant, Layout, State']],
  'overlays-alertdialog--default': [['37:2305', 'AlertDialog · компоненты и спецификация']],
  'overlays-appmodal--default': [['37:2366', 'AppModal · компоненты и спецификация']],
  'overlays-bottomsheet--default': [['37:2437', 'BottomSheet · компоненты и спецификация']],
  'overlays-modal--default': [['37:892', 'Modal · компоненты и спецификация']],
  'overlays-popconfirm--default': [['37:2466', 'Popconfirm · компоненты и спецификация']],
  'overlays-popover--default': [['37:2495', 'Popover · компоненты и спецификация']],
  'overlays-tooltip--default': [['37:2524', 'Tooltip · компоненты и спецификация']],
};

export function figmaDesignsFor(storyId: string) {
  return (figmaNodes[storyId] ?? []).map(([id, name, file = figmaFile]) => ({
    type: 'figma' as const,
    name,
    url: file + '?node-id=' + id.replace(':', '-'),
  }));
}
