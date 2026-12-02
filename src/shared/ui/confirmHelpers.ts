import type { ModalFuncProps } from 'antd';
import type { AppButtonProps } from './AppButton';

type OkType = ModalFuncProps['okType'];

export const okLook = (okType: OkType): Pick<AppButtonProps, 'type' | 'danger'> =>
  okType === 'danger' ? { type: 'primary', danger: true } : { type: okType ?? 'primary' };

const isPromise = (value: unknown): value is Promise<unknown> =>
  !!value && typeof (value as Promise<unknown>).then === 'function';

/** Runs the confirm handler like antd does: a returned promise keeps the button loading until it settles */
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
    // antd keeps the confirmation open when the promise is rejected
    return false;
  } finally {
    setBusy(false);
  }
};
