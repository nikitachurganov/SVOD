import { useId, useRef, useState, type ComponentRef, type ReactElement } from 'react';
import { Checkbox } from '@/components/ui/fields/choices';
import { Button } from '@/components/ui/button';
import { Popover, PopoverAnchor, PopoverContent, PopoverTitle } from '@/components/ui/popover';
import { AI_PROVIDER_NAME } from '@/shared/config/aiProvider';

type Props = {
  children: ReactElement;
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

function ConsentForm({ onCancel, onConfirm }: Pick<Props, 'onCancel' | 'onConfirm'>) {
  const [checked, setChecked] = useState(false);
  const [showError, setShowError] = useState(false);
  const checkbox = useRef<ComponentRef<typeof Checkbox>>(null);
  const errorId = useId();

  function handleContinue() {
    if (!checked) {
      setShowError(true);
      checkbox.current?.focus();
      return;
    }
    onConfirm();
  }

  return (
    <>
      <div>ИИ-помощник передаст внешнему сервису {AI_PROVIDER_NAME} следующие данные</div>
      <ul className="my-0 list-disc space-y-1 pl-5">
        <li>Сводные показатели опроса</li>
        <li>Тексты вопросов</li>
        <li>Цитаты из открытых ответов. Телефоны и электронные адреса скрываются автоматически. Имена и другие личные данные нужно обезличить заранее.</li>
      </ul>
      <div>
        <Checkbox
          ref={checkbox}
          checked={checked}
          aria-invalid={showError}
          aria-describedby={showError ? errorId : undefined}
          styles={{
            root: { alignItems: 'flex-start' },
            icon: {
              flex: 'none',
              alignSelf: 'flex-start',
              marginTop: 1,
              borderColor: showError ? 'var(--app-error)' : undefined,
            },
          }}
          onChange={event => {
            setChecked(event.target.checked);
            setShowError(false);
          }}
        >
          Подтверждаю, что вправе передать эти данные. Опрос анонимный или респонденты согласились на такую обработку.
        </Checkbox>
        {showError && (
          <div id={errorId} role="alert" className="mt-1 text-sm text-destructive">
            Подтвердите право на передачу данных
          </div>
        )}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>Отмена</Button>
        <Button type="button" size="sm" onClick={handleContinue}>Продолжить</Button>
      </div>
    </>
  );
}

export function AiConsentPopover({ children, open, onCancel, onConfirm }: Props) {
  const titleId = useId();
  return (
    <Popover open={open} onOpenChange={next => { if (!next) onCancel(); }}>
      <PopoverAnchor asChild>{children}</PopoverAnchor>
      <PopoverContent side="top" align="end" sideOffset={10} collisionPadding={12}
        aria-labelledby={titleId}
        className="sv-ui max-h-[var(--radix-popover-content-available-height)] w-[min(400px,calc(100vw-24px))] gap-3 overflow-y-auto rounded-xl bg-popover p-4">
        <PopoverTitle id={titleId} className="m-0 text-base font-semibold">Передать данные опроса ИИ?</PopoverTitle>
        {open && <ConsentForm onCancel={onCancel} onConfirm={onConfirm} />}
      </PopoverContent>
    </Popover>
  );
}
