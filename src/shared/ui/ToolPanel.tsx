import { useMemo, useState, type CSSProperties } from 'react';
import { Input } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { ScrollArea } from 'radix-ui';
import { DraggableFieldItem } from './form-builder/DraggableFieldItem';
import { ResearchSearchField } from './survey/ResearchSearchField';
import { IS_CLASSIC } from '../config/design';
import { useThemeMode } from '../context/theme.context';
import type { FieldBackground } from './fieldBackground';
import './ToolPanel.css';

// Headings follow the type scale of docs/BRANDING.md, like the other pages: the panel title is Title M,
// the group names are Caption in sentence case (capitals are kept for short badges only)
const PANEL_TITLE_STYLE: CSSProperties = {
  fontFamily: 'var(--app-font-display)',
  fontSize: 16,
  lineHeight: '24px',
  fontWeight: 500,
  color: 'var(--app-text)',
};
const GROUP_LABEL_STYLE: CSSProperties = {
  display: 'block',
  fontSize: 12,
  lineHeight: '16px',
  fontWeight: 500,
  marginBottom: 8,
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
    iconColor: 'var(--app-link)',
    iconBg: 'var(--app-highlight)',
  },
  'Контактная информация': {
    type: 'contact',
    label: 'Контактная информация',
    icon: 'material-symbols:person-rounded',
    iconColor: 'var(--app-success)',
    iconBg: 'color-mix(in srgb, var(--app-success) 15%, transparent)',
  },
  'Дата и время': {
    type: 'datetime',
    label: 'Дата и время',
    icon: 'material-symbols:calendar-today-rounded',
    iconColor: 'var(--app-warning)',
    iconBg: 'color-mix(in srgb, var(--app-warning) 15%, transparent)',
  },
  'Поля загрузки файлов': {
    type: 'file',
    label: 'Поля загрузки файлов',
    icon: 'material-symbols:upload-file-rounded',
    iconColor: 'var(--app-info)',
    iconBg: 'color-mix(in srgb, var(--app-info) 15%, transparent)',
  },
};

// ─────────────────────────────────────────────────────────────────────────────

interface FieldTypeItem {
  key: string;
  label: string;
  iconName: string;
  category: string;
}

const ALL_FIELDS: FieldTypeItem[] = [
  { key: 'group', label: 'Группа полей', iconName: 'material-symbols:folder-open-rounded', category: 'Структура' },
  { key: 'textBlock', label: 'Текст без вопроса', iconName: 'material-symbols:subject-rounded', category: 'Структура' },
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

const CATEGORIES = [...new Set(ALL_FIELDS.map((f) => f.category))];

interface ToolPanelProps {
  searchBackground?: FieldBackground;
  isCompact?: boolean;
  onFieldAdd?: (fieldKey: string) => void;
  /** Touch layout: tap a field to add it (no drag), tighter padding */
  tapToAdd?: boolean;
  /** «Текст без вопроса» (greeting, instruction) exists in surveys only */
  allowTextBlock?: boolean;
}

export const ToolPanel = ({
  searchBackground,
  isCompact = false,
  onFieldAdd,
  tapToAdd = false,
  allowTextBlock = false,
}: ToolPanelProps) => {
  const [search, setSearch] = useState('');
  const { themeMode } = useThemeMode();
  const searchFill = searchBackground ?? (themeMode === 'dark' ? 'white' : 'gray');

  const groupedByCategory = useMemo(() => {
    const query = search.toLowerCase().trim();
    const result: Record<string, FieldTypeItem[]> = {};

    for (const category of CATEGORIES) {
      const fields = ALL_FIELDS.filter(
        (f) =>
          f.category === category &&
          (allowTextBlock || f.key !== 'textBlock') &&
          f.label.toLowerCase().includes(query),
      );
      if (fields.length > 0) {
        result[category] = fields;
      }
    }

    return result;
  }, [search, allowTextBlock]);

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
            rowGap: 4,
            columnGap: 8,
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
                iconColor={meta?.iconColor}
                iconBackground={meta?.iconBg}
                onDoubleClickAdd={onFieldAdd}
                tapToAdd={tapToAdd}
              />
            );
          })}
        </div>
      </div>
    ))
  ) : (
    <div style={{ padding: '24px 16px', textAlign: 'center' }}>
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
        gap: 16,
        alignSelf: 'stretch',
        ...(pinHeader ? { flex: 1, minHeight: 0 } : null),
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          alignSelf: 'stretch',
          ...(pinHeader ? {
            flexShrink: 0,
            paddingBlockStart: IS_CLASSIC ? padding : 0,
            paddingInline: inlinePadding,
          } : null),
        }}
      >
        <span className={pinHeader && !IS_CLASSIC ? 'flex h-9 items-center' : undefined}
          style={IS_CLASSIC ? { fontWeight: 600, fontSize: 14 } : PANEL_TITLE_STYLE}>Поля формы</span>
        {IS_CLASSIC ? (
          <Input size="small" prefix={<SearchOutlined aria-hidden />} allowClear
            placeholder="Поиск поля" aria-label="Поиск по полям формы"
            value={search} onChange={(event) => setSearch(event.target.value)} />
        ) : (
          <ResearchSearchField background={searchFill} clearable
            placeholder="Поиск поля" aria-label="Поиск по полям формы"
            value={search} onChange={setSearch} />
        )}
      </div>

      {pinHeader ? (
        <ScrollArea.Root className="tool-panel__scroll" type="auto" style={{ marginInline: inlinePadding }}>
          <ScrollArea.Viewport
            className="tool-panel__viewport"
            role="region"
            aria-label="Список полей формы"
            tabIndex={0}
            disableImplicitContentElement
          >
            <ScrollArea.Content
              className="tool-panel__groups"
              style={{ display: 'flex', paddingBlockEnd: padding }}
            >
              {fieldGroups}
            </ScrollArea.Content>
          </ScrollArea.Viewport>
          <ScrollArea.Scrollbar className="app-scrollbar" orientation="vertical">
            <ScrollArea.Thumb className="app-scrollbar__thumb" />
          </ScrollArea.Scrollbar>
        </ScrollArea.Root>
      ) : <div className="tool-panel__groups">{fieldGroups}</div>}
    </div>
  );
};
