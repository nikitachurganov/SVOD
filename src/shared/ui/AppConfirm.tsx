import { useEffect, useState, type ReactNode } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover';
import { AppButton, type AppButtonProps } from './AppButton';

import { okLook, runHandler, type ConfirmOptions } from './confirmHelpers';

// ---------------------------------------------------------------- Popconfirm

export type AppPopconfirmProps = {
  title: ReactNode | (() => ReactNode);
  description?: ReactNode | (() => ReactNode);
  children: ReactNode;
  okText?: ReactNode;
  cancelText?: ReactNode;
  okType?: ConfirmOptions['okType'];
  okButtonProps?: AppButtonProps;
  cancelButtonProps?: AppButtonProps;
  showCancel?: boolean;
  onConfirm?: () => unknown;
  onCancel?: () => void;
  disabled?: boolean;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  placement?: string;
};

const sideOf = (placement: AppPopconfirmProps['placement']) => {
  const side = String(placement ?? 'top');
  if (side.startsWith('bottom')) return 'bottom';
  if (side.startsWith('left')) return 'left';
  if (side.startsWith('right')) return 'right';
  return 'top';
};

/** Props a wrapper such as a tooltip puts on its child; they have to reach the trigger element */
const isTriggerProp = (key: string) =>
  key === 'ref' || key === 'className' || key === 'style' || /^on(Mouse|Pointer|Focus|Blur|Context)/.test(key);

export const AppPopconfirm = (props: AppPopconfirmProps) => {
  const {
    title,
    description,
    okText = 'OK',
    cancelText = 'Отмена',
    okType,
    okButtonProps,
    cancelButtonProps,
    showCancel = true,
    onConfirm,
    onCancel,
    disabled,
    defaultOpen = false,
    open: controlledOpen,
    onOpenChange,
    placement,
    children,
  } = props;
  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const open = controlledOpen ?? innerOpen;
  const [busy, setBusy] = useState(false);

  const setOpen = (next: boolean) => {
    setInnerOpen(next);
    onOpenChange?.(next);
  };

  const triggerProps = Object.fromEntries(
    Object.entries(props).filter(([key]) => isTriggerProp(key)),
  );

  const confirm = async () => {
    const done = await runHandler(() => onConfirm?.(), setBusy);
    if (done) setOpen(false);
  };

  const cancel = () => {
    onCancel?.();
    setOpen(false);
  };

  return (
    <Popover open={open && !disabled} onOpenChange={(next) => !disabled && !busy && setOpen(next)}>
      <PopoverTrigger asChild {...triggerProps}>
        {children}
      </PopoverTrigger>
      <PopoverContent side={sideOf(placement)} className="w-auto max-w-80">
        <PopoverHeader>
          <PopoverTitle>{typeof title === 'function' ? title() : title}</PopoverTitle>
          {description ? (
            <PopoverDescription>
              {typeof description === 'function' ? description() : description}
            </PopoverDescription>
          ) : null}
        </PopoverHeader>
        <div className="flex justify-end gap-2">
          {showCancel ? (
            <AppButton size="small" disabled={busy} {...cancelButtonProps} onClick={cancel}>
              {cancelText}
            </AppButton>
          ) : null}
          <AppButton
            size="small"
            {...okLook(okType)}
            loading={busy}
            {...okButtonProps}
            onClick={() => void confirm()}
          >
            {okText}
          </AppButton>
        </div>
      </PopoverContent>
    </Popover>
  );
};


// ---------------------------------------------------------------- Modal.confirm

const CLOSE_ANIMATION_MS = 200;

export const ConfirmDialog = ({ config, onClosed }: { config: ConfirmOptions; onClosed: () => void }) => {
  const {
    title,
    content,
    okText = 'OK',
    cancelText = 'Отмена',
    okCancel = true,
    okType,
    okButtonProps,
    cancelButtonProps,
    onOk,
    onCancel,
  } = config;
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) return undefined;
    const timer = window.setTimeout(onClosed, CLOSE_ANIMATION_MS);
    return () => window.clearTimeout(timer);
  }, [open, onClosed]);

  const close = () => setOpen(false);

  // A handler that takes an argument gets `close` and decides itself when to close
  const ok = async () => {
    if (onOk && onOk.length > 0) {
      onOk(close);
      return;
    }
    if (await runHandler(() => onOk?.(), setBusy)) close();
  };

  const cancel = async () => {
    if (onCancel && onCancel.length > 0) {
      onCancel(close);
      return;
    }
    if (await runHandler(() => onCancel?.(), setBusy)) close();
  };

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !busy && void cancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title as ReactNode}</AlertDialogTitle>
          {content ? <AlertDialogDescription>{content as ReactNode}</AlertDialogDescription> : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          {okCancel ? (
            <AppButton disabled={busy} {...cancelButtonProps} onClick={() => void cancel()}>
              {cancelText}
            </AppButton>
          ) : null}
          <AppButton {...okLook(okType)} loading={busy} {...okButtonProps} onClick={() => void ok()}>
            {okText}
          </AppButton>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
