import { useRef, type CSSProperties, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { BottomSheetContent } from '@/components/ui/bottom-sheet';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { AppButton, type AppButtonProps } from './AppButton';
import { confirmDialog } from './confirmDialog';

export interface AppModalProps {
  open?: boolean;
  title: ReactNode;
  children?: ReactNode;
  width?: number;
  phoneSheet?: boolean;
  className?: string;
  rootClassName?: string;
  keyboard?: boolean;
  closable?: boolean;
  maskClosable?: boolean;
  styles?: { container?: CSSProperties; body?: CSSProperties };
  footer?: ReactNode;
  okText?: ReactNode;
  cancelText?: ReactNode;
  okButtonProps?: AppButtonProps;
  cancelButtonProps?: AppButtonProps;
  confirmLoading?: boolean;
  onOk?: () => void;
  onCancel?: () => void;
}

function AppModalBase({
  open = false, title, children, width = 520, phoneSheet, footer, onCancel, onOk,
  className = '', rootClassName = '', styles, closable = true, keyboard = true, maskClosable = true,
  okText = 'OK', cancelText = 'Отмена', okButtonProps, cancelButtonProps, confirmLoading,
}: AppModalProps) {
  const phone = useMediaQuery('(max-width: 767px)');
  const sheet = phoneSheet && phone;
  const trigger = useRef<HTMLElement | null>(null);
  const behavior = {
    onOpenAutoFocus() {
      trigger.current = document.activeElement as HTMLElement;
    },
    onCloseAutoFocus(event: Event) {
      event.preventDefault();
      trigger.current?.focus({ preventScroll: true });
    },
    onEscapeKeyDown(event: KeyboardEvent) {
      if (!keyboard || document.querySelector('.sv-tour')) event.preventDefault();
    },
    onPointerDownOutside(event: CustomEvent<{ originalEvent: PointerEvent }>) {
      const target = event.detail.originalEvent.target;
      if (!maskClosable || (target instanceof Element && target.closest('.sv-tour'))) event.preventDefault();
    },
  };
  const actions = footer === undefined ? (
    <div className={sheet ? 'flex flex-col-reverse gap-2' : 'flex flex-wrap justify-end gap-2'}>
      <AppButton {...cancelButtonProps} onClick={onCancel}>{cancelText}</AppButton>
      <AppButton type="primary" loading={confirmLoading} {...okButtonProps} onClick={onOk}>{okText}</AppButton>
    </div>
  ) : Array.isArray(footer) ? <div className="sv-actions">{footer}</div> : footer;
  const heading = <DialogTitle className={title == null ? 'sr-only' : 'pr-8'}>{title ?? 'Предпросмотр'}</DialogTitle>;
  return (
    <Dialog open={open} onOpenChange={next => { if (!next) onCancel?.(); }}>
      {sheet ? (
        <BottomSheetContent {...behavior} className={'sv-modal ' + rootClassName + ' ' + className} close={() => {
          if (!closable || !onCancel || confirmLoading) return false;
          onCancel();
          return true;
        }}>
          {heading}
          {children}
          {actions}
        </BottomSheetContent>
      ) : (
        <DialogContent
          aria-describedby={undefined}
          {...behavior}
          header={title == null ? undefined : heading}
          footer={actions}
          showCloseButton={closable && !!onCancel}
          className={'sv-modal sv-ui ' + rootClassName + ' ' + className + ' max-w-[min(var(--dialog-width),calc(100vw-2rem))] sm:max-w-[min(var(--dialog-width),calc(100vw-2rem))]'}
          style={{ '--dialog-width': width + 'px', ...styles?.container } as CSSProperties}
        >
          {title == null && heading}
          {styles?.body ? <div className="sv-modal-body" style={styles.body}>{children}</div> : children}
        </DialogContent>
      )}
    </Dialog>
  );
}

export const AppModal = Object.assign(AppModalBase, { confirm: confirmDialog });
