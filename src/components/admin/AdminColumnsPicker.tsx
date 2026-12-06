import { useState } from 'react';
import { Checkbox, Input, Popover, Space } from 'antd';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { DeleteOutlined, SettingOutlined } from '../../shared/ui/materialIcons';
import type { ColumnPreset } from './useColumnPresets';

const PRESET_NAME_MAX = 40;

interface Props {
  columns: { key: string; title: string }[];
  visible: string[];
  presets: ColumnPreset[];
  activePreset: string | undefined;
  onChange: (keys: string[]) => void;
  onSavePreset: (name: string) => void;
  onDeletePreset: (name: string) => void;
}

/** Turns the columns of the user table on and off and keeps named sets of them */
export const AdminColumnsPicker = ({
  columns,
  visible,
  presets,
  activePreset,
  onChange,
  onSavePreset,
  onDeletePreset,
}: Props) => {
  const [name, setName] = useState('');
  const trimmed = name.trim();

  const save = () => {
    if (!trimmed) return;
    onSavePreset(trimmed);
    setName('');
  };

  const content = (
    <div className="admin-columns">
      <div className="admin-columns__head">Пресеты</div>
      {presets.length === 0 ? (
        <div className="admin-columns__hint">
          Отметьте нужные столбцы и сохраните набор, чтобы быстро к нему возвращаться.
        </div>
      ) : (
        <ul className="admin-columns__presets">
          {presets.map((preset) => (
            <li
              key={preset.name}
              className={`admin-columns__preset${preset.name === activePreset ? ' is-active' : ''}`}
            >
              <button
                type="button"
                className="admin-columns__preset-name"
                onClick={() => onChange(preset.columns)}
                title="Показать столбцы этого пресета"
              >
                {preset.name}
              </button>
              <Button
                type="text"
                size="small"
                icon={<DeleteOutlined />}
                aria-label={`Удалить пресет «${preset.name}»`}
                onClick={() => onDeletePreset(preset.name)}
              />
            </li>
          ))}
        </ul>
      )}
      <Space.Compact className="admin-columns__save">
        <Input
          size="small"
          placeholder="Название набора"
          value={name}
          maxLength={PRESET_NAME_MAX}
          onChange={(event) => setName(event.target.value)}
          onPressEnter={save}
        />
        <Button size="small" type="primary" disabled={!trimmed} onClick={save}>
          Сохранить
        </Button>
      </Space.Compact>

      <div className="admin-columns__head">
        Столбцы
        <Button
          type="link"
          size="small"
          onClick={() => onChange(columns.map((column) => column.key))}
          disabled={visible.length === columns.length}
        >
          Показать все
        </Button>
      </div>
      <Checkbox.Group
        className="admin-columns__list"
        value={visible}
        onChange={(keys) => onChange(keys as string[])}
        options={columns.map((column) => ({ value: column.key, label: column.title }))}
      />
    </div>
  );

  return (
    <Popover content={content} trigger="click" placement="bottomRight" arrow={false}>
      <Button icon={<SettingOutlined />}>
        Столбцы{activePreset ? `: ${activePreset}` : ''}
      </Button>
    </Popover>
  );
};
