import type { ReactNode } from 'react';
import type { AppButtonProps } from './AppButton';

type OkType = AppButtonProps['type'] | 'danger';

export interface ConfirmOptions {
  title: ReactNode;
  content?: ReactNode;
  okText?: ReactNode;
  cancelText?: ReactNode;
  okCancel?: boolean;
  okType?: OkType;
  okButtonProps?: AppButtonProps;
  cancelButtonProps?: AppButtonProps;
  onOk?: (close?: () => void) => unknown;
  onCancel?: (close?: () => void) => unknown;
}

export const okLook = (okType: OkType): Pick<AppButtonProps, 'type' | 'danger'> =>
  okType === 'danger' ? { type: 'primary', danger: true } : { type: okType ?? 'primary' };

const isPromise = (value: unknown): value is Promise<unknown> =>
  !!value && typeof (value as Promise<unknown>).then === 'function';

/** Runs the confirm handler: a returned promise keeps the button loading until it settles */
export const runHandler = async (
  handler: (() => unknown) | undefined,
  setBusy: (busy: boolean) => void,
): Promise<boolean> => {
  const result = handler?.();
  if (!isPromise(result)) return true;
  setBusy(true);
  try {
    await result;
    return true;
  } catch {
    // Keep the confirmation open when the promise is rejected
    return false;
  } finally {
    setBusy(false);
  }
};
