import { Button as UiButton } from '@/components/ui/button';
import { useState, type FormEvent } from 'react';
import { Check, Save, Trash2 } from 'lucide-react';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { BottomSheetContent } from '@/components/ui/bottom-sheet';
import { Dialog, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { ColumnsOutlined } from '../../shared/ui/materialIcons';
import { useMediaQuery } from '../../shared/hooks/useMediaQuery';
import { menuCardClass, menuRowClass } from '@/components/ui/menu-styles';
import { sheetRowClass, sheetSeparatorClass } from '../layout/menuStyles';
import type { ColumnPreset } from './useColumnPresets';

const PRESET_NAME_MAX = 40;

/** A row of the popup: the account menu's item, drawn as a plain button */
const popupRowClass = cn(menuRowClass, 'w-full shrink-0 border-0 bg-transparent text-left text-foreground transition-colors');

interface Props {
  columns: { key: string; title: string }[];
  visible: string[];
  presets: ColumnPreset[];
  activePreset: string | undefined;
  onChange: (keys: string[]) => void;
  onSavePreset: (name: string) => void;
  onDeletePreset: (name: string) => void;
  /** The look of the opening button, shared with its neighbours in the filter row */
  buttonClassName?: string;
}

/**
 * Turns the columns of the user table on and off and keeps named sets of them. It reads like the
 * account menu: a popup on a computer, a bottom sheet on a phone. A popover rather than a dropdown
 * menu, because the name of a set is typed inside it.
 */
export const AdminColumnsPicker = ({
  columns,
  visible,
  presets,
  activePreset,
  onChange,
  onSavePreset,
  onDeletePreset,
  buttonClassName,
}: Props) => {
  const isPhone = useMediaQuery('(max-width: 767px)');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const trimmed = name.trim();

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!trimmed) return;
    onSavePreset(trimmed);
    setName('');
  };

  const toggle = (key: string) =>
    onChange(visible.includes(key) ? visible.filter((shown) => shown !== key) : [...visible, key]);

  const rowClass = isPhone ? sheetRowClass : popupRowClass;
  const iconClass = cn('shrink-0 text-muted-foreground', isPhone ? 'size-5' : 'size-4');
  const headClass = cn('flex shrink-0 items-center justify-between gap-3 font-semibold text-foreground', isPhone ? 'px-2 text-sm' : 'px-3 py-2 text-xs');
  const separator = <div className={cn(sheetSeparatorClass, !isPhone && 'my-2')} aria-hidden="true" />;

  const presetSection = (
    <>
      <div className={headClass}>Пресеты</div>
      {presets.length === 0 ? (
        <div className={cn('shrink-0 pb-2 text-muted-foreground', isPhone ? 'px-2 text-xs' : 'px-3 text-[11px]')}>
          Отметьте нужные столбцы и сохраните набор, чтобы быстро к нему возвращаться.
        </div>
      ) : (
        <ul className={cn('flex shrink-0 flex-col', !isPhone && 'max-h-32 overflow-y-auto')}>
          {presets.map((preset) => (
            <li key={preset.name} className="flex shrink-0 items-center gap-1">
              <UiButton variant="ghost" size="sm"
                type="button"
                className={cn(rowClass, 'min-w-0 flex-1', preset.name === activePreset && 'bg-fill-hover')}
                aria-pressed={preset.name === activePreset}
                title="Показать столбцы этого пресета"
                onClick={() => onChange(preset.columns)}
              >
                <span className="truncate">{preset.name}</span>
                {preset.name === activePreset && <Check className={iconClass} aria-hidden="true" />}
              </UiButton>
              <UiButton variant="ghost" size="icon-sm"
                type="button"

                aria-label={`Удалить пресет «${preset.name}»`}
                onClick={() => onDeletePreset(preset.name)}
              >
                <Trash2 className={iconClass} aria-hidden="true" />
              </UiButton>
            </li>
          ))}
        </ul>
      )}
      {/* The same grey strip as the theme switch of the account menu */}
      <form onSubmit={save} className="flex shrink-0 items-center gap-1 rounded-lg bg-fill-hover p-1 [[data-keyboard]_&]:focus-within:ring-2 [[data-keyboard]_&]:focus-within:ring-ring">
        <input
          className={cn('min-w-0 flex-1 border-0 bg-transparent px-2 text-foreground outline-none focus-visible:outline-none', isPhone ? 'h-10 text-base' : 'h-7 text-xs')}
          placeholder="Название набора"
          aria-label="Название набора"
          value={name}
          maxLength={PRESET_NAME_MAX}
          onChange={(event) => setName(event.target.value)}
        />
        <UiButton variant="secondary" size="icon-sm"
          type="submit"

          disabled={!trimmed}
          aria-label="Сохранить набор"
          title="Сохранить набор"
        >
          <Save className={isPhone ? 'size-5' : 'size-3.5'} aria-hidden="true" />
        </UiButton>
      </form>
    </>
  );

  const columnSection = (
    <>
      <div className={headClass}>
        Столбцы
        {visible.length < columns.length && (
          <UiButton variant="ghost" size="sm"
            type="button"

            onClick={() => onChange(columns.map((column) => column.key))}
          >
            Показать все
          </UiButton>
        )}
      </div>
      {/* On a computer only the list scrolls; the sheet of a phone scrolls as a whole */}
      <div role="group" aria-label="Столбцы" className={cn('flex flex-col', isPhone ? 'shrink-0' : 'min-h-0 overflow-y-auto')}>
        {columns.map((column) => {
          const shown = visible.includes(column.key);
          return (
            <button key={column.key} type="button" role="checkbox" aria-checked={shown} className={rowClass} onClick={() => toggle(column.key)}>
              <span className={cn('truncate', !shown && 'text-muted-foreground')}>{column.title}</span>
              {shown && <Check className={iconClass} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </>
  );

  const trigger = (
    <Button
      className={buttonClassName}
      icon={<ColumnsOutlined />}
      aria-label="Столбцы"
      title={activePreset ? `Столбцы: ${activePreset}` : 'Столбцы'}
    />
  );

  // The focus goes to the menu itself: on a phone a focused field would bring the keyboard up at once
  const focusMenu = (event: Event) => {
    event.preventDefault();
    (event.currentTarget as HTMLElement).focus();
  };

  if (isPhone) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>{trigger}</DialogTrigger>
        <BottomSheetContent close={() => { setOpen(false); return true; }} onOpenAutoFocus={focusMenu}>
          <DialogTitle className="shrink-0 px-2 pb-1 text-base font-semibold">Столбцы таблицы</DialogTitle>
          {presetSection}
          {separator}
          {columnSection}
        </BottomSheetContent>
      </Dialog>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={12}
        aria-label="Столбцы таблицы"
        onOpenAutoFocus={focusMenu}
        className={cn(menuCardClass, 'sv-ui max-h-(--radix-popover-content-available-height) gap-0')}
      >
        {presetSection}
        {separator}
        {columnSection}
      </PopoverContent>
    </Popover>
  );
};
