import { Minus } from 'lucide-react';
import { useMemo, useState, type CSSProperties } from 'react';
import { Input } from '@/components/ui/fields/text';
import { SearchOutlined } from '@/shared/ui/materialIcons';
import { AppScrollArea } from '@/shared/ui/AppScrollArea';
import { DraggableFieldItem } from './form-builder/DraggableFieldItem';
import { ResearchSearchField } from './survey/ResearchSearchField';
import { IS_CLASSIC } from '../config/design';
import type { FieldBackground } from './fieldBackground';
import './ToolPanel.css';

// Headings follow the type scale of docs/BRANDING.md, like the other pages: the panel title is Title M,
// the group names are Caption in sentence case (capitals are kept for short badges only)
const PANEL_TITLE_STYLE: CSSProperties = {
  fontFamily: 'var(--app-font-display)',
  fontSize: 'var(--text-base)',
  lineHeight: 'var(--text-base--line-height)',
  fontWeight: 'var(--font-medium)',
  color: 'var(--app-text)',
};
const GROUP_LABEL_STYLE: CSSProperties = {
  display: 'block',
  fontSize: 'var(--text-xs)',
  lineHeight: 'var(--text-xs--line-height)',
  fontWeight: 'var(--font-medium)',
  marginBottom: 'var(--space-8px)',
  color: 'var(--app-text-secondary)',
};
const CLASSIC_GROUP_LABEL_STYLE: CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontWeight: 600,
  textTransform: 'uppercase',
  letterSpacing: '0.06em',
  marginBottom: 8,
  color: 'var(--app-text-placeholder)',
};

// ─── Color config for tool-panel field groups ─────────────────────────────────

interface FieldGroupMeta {
  type: string;
  label: string;
  icon: string;
  iconColor: string;
  iconBg: string;
}

function fieldAccent(color: string) {
  return { iconColor: color, iconBg: `color-mix(in srgb, ${color} 15%, transparent)` };
}

const FIELD_GROUP_META: Record<string, FieldGroupMeta> = {
  'Структура': {
    type: 'structure',
    label: 'Структура',
    icon: 'material-symbols:folder-open-rounded',
    iconColor: 'var(--app-text-secondary)',
    iconBg: 'var(--app-surface-hover)',
  },
  'Основные поля': {
    type: 'basic',
    label: 'Основные поля',
    icon: 'material-symbols:text-fields-rounded',
    iconColor: IS_CLASSIC ? 'var(--app-link)' : 'var(--semantic-icon-brand)',
    iconBg: 'var(--app-highlight)',
  },
  'Контактная информация': {
    type: 'contact',
    label: 'Контактная информация',
    icon: 'material-symbols:person-rounded',
    ...fieldAccent(IS_CLASSIC ? 'var(--app-success)' : 'var(--semantic-surface-success)'),
  },
  'Дата и время': {
    type: 'datetime',
    label: 'Дата и время',
    icon: 'material-symbols:calendar-today-rounded',
    ...fieldAccent(IS_CLASSIC ? 'var(--app-warning)' : 'var(--semantic-surface-warning)'),
  },
  'Поля загрузки файлов': {
    type: 'file',
    label: 'Поля загрузки файлов',
    icon: 'material-symbols:upload-file-rounded',
    ...fieldAccent(IS_CLASSIC ? 'var(--app-info)' : 'var(--semantic-surface-blue)'),
  },
};

// ─────────────────────────────────────────────────────────────────────────────

export interface FieldTypeItem {
  key: string;
  label: string;
  iconName: string | import('lucide-react').LucideIcon;
  category: string;
}

const ALL_FIELDS: FieldTypeItem[] = [
  { key: 'group', label: 'Группа полей', iconName: 'material-symbols:folder-open-rounded', category: 'Структура' },
  { key: 'textBlock', label: 'Текст без вопроса', iconName: 'material-symbols:subject-rounded', category: 'Структура' },
  { key: 'divider', label: 'Разделитель', iconName: Minus, category: 'Структура' },
  { key: 'input', label: 'Короткий текст', iconName: 'material-symbols:text-fields-rounded', category: 'Основные поля' },
  { key: 'textarea', label: 'Длинный текст', iconName: 'material-symbols:notes-rounded', category: 'Основные поля' },
  { key: 'select', label: 'Выпадающий список', iconName: 'material-symbols:arrow-drop-down-rounded', category: 'Основные поля' },
  { key: 'checkbox', label: 'Несколько вариантов', iconName: 'material-symbols:library-add-check-rounded', category: 'Основные поля' },
  { key: 'radio', label: 'Один вариант', iconName: 'material-symbols:radio-button-checked-rounded', category: 'Основные поля' },
  { key: 'yesNo', label: 'Да / Нет', iconName: 'material-symbols:toggle-on-rounded', category: 'Основные поля' },
  { key: 'number', label: 'Число', iconName: 'material-symbols:pin-rounded', category: 'Основные поля' },
  { key: 'rating', label: 'Оценка по шкале', iconName: 'material-symbols:star-rate-rounded', category: 'Основные поля' },
  { key: 'fullName', label: 'Полное имя', iconName: 'material-symbols:person-rounded', category: 'Контактная информация' },
  { key: 'phone', label: 'Номер телефона', iconName: 'material-symbols:phone-enabled-rounded', category: 'Контактная информация' },
  { key: 'email', label: 'Электронная почта', iconName: 'material-symbols:mail-rounded', category: 'Контактная информация' },
  { key: 'location', label: 'Страна и город', iconName: 'material-symbols:public-rounded', category: 'Контактная информация' },
  { key: 'date', label: 'Дата', iconName: 'material-symbols:calendar-today-rounded', category: 'Дата и время' },
  { key: 'dateTime', label: 'Дата и время', iconName: 'material-symbols:event-rounded', category: 'Дата и время' },
  { key: 'time', label: 'Время', iconName: 'material-symbols:schedule-rounded', category: 'Дата и время' },
  { key: 'fileVector', label: 'Векторные файлы', iconName: 'material-symbols:polyline-rounded', category: 'Поля загрузки файлов' },
  { key: 'fileImage', label: 'Изображения', iconName: 'material-symbols:image-rounded', category: 'Поля загрузки файлов' },
  { key: 'fileDocument', label: 'Документы', iconName: 'material-symbols:docs-rounded', category: 'Поля загрузки файлов' },
];

interface ToolPanelProps {
  items?: FieldTypeItem[];
  title?: string;
  iconColor?: string;
  searchPlaceholder?: string;
  clickToAdd?: boolean;
  searchBackground?: FieldBackground;
  isCompact?: boolean;
  onFieldAdd?: (fieldKey: string) => void;
  /** Touch layout: tap a field to add it (no drag), tighter padding */
  tapToAdd?: boolean;
  /** «Текст без вопроса» (greeting, instruction) exists in surveys only */
  allowTextBlock?: boolean;
}

export const ToolPanel = ({
  items = ALL_FIELDS,
  title = 'Поля формы',
  iconColor,
  searchPlaceholder,
  clickToAdd = false,
  searchBackground = 'gray',
  isCompact = false,
  onFieldAdd,
  tapToAdd = false,
  allowTextBlock = false,
}: ToolPanelProps) => {
  const [search, setSearch] = useState('');

  const groupedByCategory = useMemo(() => {
    const query = search.toLowerCase().trim();
    const result: Record<string, FieldTypeItem[]> = {};

    for (const category of new Set(items.map((item) => item.category))) {
      const fields = items.filter(
        (f) =>
          f.category === category &&
          (allowTextBlock || (f.key !== 'textBlock' && f.key !== 'divider')) &&
          f.label.toLowerCase().includes(query),
      );
      if (fields.length > 0) {
        result[category] = fields;
      }
    }

    return result;
  }, [search, allowTextBlock, items]);

  const hasResults = Object.keys(groupedByCategory).length > 0;
  // Beside the canvas the title and the search stay put and only the list of fields scrolls;
  // in the phone sheet (tapToAdd) the sheet itself scrolls, as before
  const pinHeader = !tapToAdd;
  const padding = tapToAdd ? 16 : 20;
  // New design: the editor container gives the left field, so the title and the fields start at the edge of the header
  const inlinePadding = IS_CLASSIC ? padding : 0;

  const fieldGroups = hasResults ? (
    Object.entries(groupedByCategory).map(([category, fields]) => (
      <div key={category}>
        <span style={IS_CLASSIC ? CLASSIC_GROUP_LABEL_STYLE : GROUP_LABEL_STYLE}>
          {category}
        </span>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isCompact ? '1fr' : 'repeat(2, minmax(0, 1fr))',
            rowGap: 'var(--space-4px)',
            columnGap: 'var(--space-8px)',
          }}
        >
          {fields.map((item) => {
            const meta = FIELD_GROUP_META[item.category];
            return (
              <DraggableFieldItem
                key={item.key}
                fieldKey={item.key}
                label={item.label}
                iconName={item.iconName}
                iconColor={iconColor ?? meta?.iconColor}
                iconBackground={meta?.iconBg}
                onDoubleClickAdd={onFieldAdd}
                tapToAdd={tapToAdd}
                clickToAdd={clickToAdd}
              />
            );
          })}
        </div>
      </div>
    ))
  ) : (
    <div style={{ padding: 'var(--space-24px) var(--space-16px)', textAlign: 'center' }}>
      <span style={{ color: 'var(--app-text-secondary)' }}>Поля не найдены</span>
    </div>
  );

  return (
    <div
      style={{
        display: 'flex',
        padding: pinHeader ? 0 : padding,
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 'var(--space-16px)',
        alignSelf: 'stretch',
        ...(pinHeader ? { flex: 1, minHeight: 0 } : null),
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-12px)',
          alignSelf: 'stretch',
          ...(pinHeader ? {
            flexShrink: 0,
            paddingBlockStart: IS_CLASSIC ? padding : 0,
            paddingInline: inlinePadding,
          } : null),
        }}
      >
        {title && <span className={pinHeader && !IS_CLASSIC ? 'flex h-9 items-center' : undefined}
          style={IS_CLASSIC ? { fontWeight: 600, fontSize: 14 } : PANEL_TITLE_STYLE}>{title}</span>}
        {IS_CLASSIC ? (
          <Input size="small" prefix={<SearchOutlined aria-hidden />} allowClear onClear={() => setSearch('')}
            placeholder={searchPlaceholder ?? 'Поиск поля'} aria-label={searchPlaceholder ?? 'Поиск по полям формы'}
            value={search} onChange={(event) => setSearch(event.target.value)} />
        ) : (
          <ResearchSearchField background={searchBackground} clearable className="[&>svg]:text-[color:var(--primitive-icon-primary)]"
            placeholder={searchPlaceholder ?? 'Поиск по вопросам'} aria-label={searchPlaceholder ?? 'Поиск по полям формы'}
            value={search} onChange={setSearch} />
        )}
      </div>

      {pinHeader ? (
        <AppScrollArea label="Список полей формы" className="tool-panel__scroll" style={{ marginInline: inlinePadding }}
          viewportProps={{ className: 'tool-panel__viewport' }}
          contentProps={{ className: 'tool-panel__groups', style: { display: 'flex', paddingBlockEnd: padding } }}>
          {fieldGroups}
        </AppScrollArea>
      ) : <div className="tool-panel__groups">{fieldGroups}</div>}
    </div>
  );
};
