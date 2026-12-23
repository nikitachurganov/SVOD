import { Button as UiButton } from '@/components/ui/button';
import { useState } from 'react';
import { Checkbox } from '@/components/ui/fields/choices';
import { Check, ChevronDown, ListFilter } from 'lucide-react';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { BottomSheetContent } from '@/components/ui/bottom-sheet';
import { Dialog, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { FiltersScreenContent } from '@/components/ui/filters-screen';
import { cn } from '@/lib/utils';
import { sheetRowClass } from '../layout/menuStyles';

const NO_TIER = 'Все тарифы';


export interface FilterFlag {
  key: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

interface Props<Tier extends string> {
  tier: Tier | undefined;
  tierOptions: { value: Tier; label: string }[];
  onTierChange: (tier: Tier | undefined) => void;
  flags: FilterFlag[];
  onReset: () => void;
}

/**
 * The filters of a phone: one button instead of the fields, a full screen with them, and the choice
 * of a plan in a bottom sheet over it. Every change filters the table at once.
 */
export const AdminPhoneFilters = <Tier extends string>({
  tier,
  tierOptions,
  onTierChange,
  flags,
  onReset,
}: Props<Tier>) => {
  const [open, setOpen] = useState(false);
  const [tierOpen, setTierOpen] = useState(false);
  const active = (tier ? 1 : 0) + flags.filter((flag) => flag.checked).length;
  const tierLabel = tierOptions.find((option) => option.value === tier)?.label ?? NO_TIER;

  const closeTier = () => { setTierOpen(false); return true; };
  const tierRow = (value: Tier | undefined, label: string) => (
    <button
      key={label}
      type="button"
      role="radio"
      aria-checked={tier === value}
      className={sheetRowClass}
      onClick={() => { onTierChange(value); closeTier(); }}
    >
      {label}
      {tier === value && <Check className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />}
    </button>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          className="relative"
          aria-label={active > 0 ? `Фильтры, включено: ${active}` : 'Фильтры'}
          title="Фильтры"
          icon={
            <>
              <ListFilter className="size-4" />
              {active > 0 && (
                <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground" aria-hidden="true">
                  {active}
                </span>
              )}
            </>
          }
        />
      </DialogTrigger>

      <FiltersScreenContent
        footer={
          <>
            <Button className="flex-1" disabled={active === 0} onClick={onReset}>
              Сбросить
            </Button>
            <Button className="flex-1" type="primary" onClick={() => setOpen(false)}>
              Готово
            </Button>
          </>
        }
      >
        <Dialog open={tierOpen} onOpenChange={setTierOpen}>
          <DialogTrigger asChild>
            <UiButton variant="outline" size="sm"
              type="button"
              className="w-full justify-between text-left"
              aria-label={`Тариф: ${tierLabel}`}
            >
              <span className={cn('truncate', !tier && 'text-muted-foreground')}>{tier ? tierLabel : 'Тариф'}</span>
              <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </UiButton>
          </DialogTrigger>
          <BottomSheetContent close={closeTier}>
            <DialogTitle className="shrink-0 px-2 pb-1 text-base font-semibold">Тариф</DialogTitle>
            <div role="radiogroup" aria-label="Тариф" className="flex shrink-0 flex-col gap-1">
              {tierRow(undefined, NO_TIER)}
              {tierOptions.map((option) => tierRow(option.value, option.label))}
            </div>
          </BottomSheetContent>
        </Dialog>

        <div className="flex shrink-0 flex-col">
          {flags.map((flag) => (
            <Checkbox
              key={flag.key}
              className="min-h-11 items-center"
              checked={flag.checked}
              onChange={(event) => flag.onChange(event.target.checked)}
            >
              {flag.label}
            </Checkbox>
          ))}
        </div>
      </FiltersScreenContent>
    </Dialog>
  );
};
