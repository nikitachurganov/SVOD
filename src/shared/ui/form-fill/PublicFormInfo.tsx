import { Button as UiButton } from '@/components/ui/button';
import { useState } from 'react';
import { Dialog, DialogTitle } from '@/components/ui/dialog';
import { BottomSheetContent } from '@/components/ui/bottom-sheet';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

import { LEGAL } from '../../config/legal';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { InfoCircleOutlined } from '../materialIcons';

/**
 * The note about the platform and the complaint link, tucked behind an «i» button:
 * a popover on a computer, a bottom sheet on a phone.
 */
export const PublicFormInfo = () => {
  const phone = useMediaQuery('(max-width: 576px)');
  const [open, setOpen] = useState(false);

  const content = (
    <div className="public-form-info">
      <p className="public-form-info__text">
        Платформа {LEGAL.serviceName}. Сервис предоставляет техническую инфраструктуру и не является
        организатором опроса.
      </p>
      <a
        className="public-form-info__link"
        href={`mailto:${LEGAL.email}?subject=Жалоба на опрос`}
      >
        Пожаловаться на опрос
      </a>
    </div>
  );

  const button = (
    <UiButton variant="ghost" size="icon-sm"
      type="button"
      className="public-form-info__button"
      aria-label="О платформе"
      aria-expanded={open}
      onClick={phone ? () => setOpen((value) => !value) : undefined}
    >
      <InfoCircleOutlined />
    </UiButton>
  );

  if (phone) {
    return (
      <>
        {button}
        <Dialog open={open} onOpenChange={setOpen}>
          <BottomSheetContent close={() => { setOpen(false); return true; }}>
            <DialogTitle>О платформе</DialogTitle>
            {content}
          </BottomSheetContent>
        </Dialog>
      </>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent side="top" align="end">{content}</PopoverContent>
    </Popover>
  );
};
