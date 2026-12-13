import { Button as UiButton } from '@/components/ui/button';
import { useState } from 'react';
import { Drawer, Popover } from 'antd';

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
        <Drawer
          placement="bottom"
          height="auto"
          open={open}
          onClose={() => setOpen(false)}
          title="О платформе"
        >
          {content}
        </Drawer>
      </>
    );
  }

  return (
    <Popover content={content} trigger="click" placement="topRight" open={open} onOpenChange={setOpen}>
      {button}
    </Popover>
  );
};
