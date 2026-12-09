import { useId, type ComponentProps } from 'react';
import { Modal as AntModal, Drawer } from 'antd';
import { SheetHandle } from '@/components/ui/bottom-sheet';
import { IS_CLASSIC } from '../config/design';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { AppButton } from './AppButton';
import { confirmDialog } from './confirmDialog';

/**
 * The dialog of the whole app. It takes antd's props, so a screen only changes its import.
 * The production design (IS_CLASSIC) keeps antd's dialog as is. In the new design the default
 * OK / Cancel footer is drawn with the shadcn buttons; a screen's own `footer` is left untouched.
 * A dialog with `phoneSheet` is a bottom drawer on a phone.
 */
export type AppModalProps = ComponentProps<typeof AntModal> & {
  /** On a phone (new design) the window comes up from the bottom, like the app's other sheets */
  phoneSheet?: boolean;
};

const AppModalBase = ({ phoneSheet, ...props }: AppModalProps) => {
  const isPhone = useMediaQuery('(max-width: 767px)');
  const titleId = useId();
  // antd's render-function footer is built around the dialog's own buttons, so such a dialog stays one
  const sheet = !IS_CLASSIC && phoneSheet && isPhone && typeof props.footer !== 'function';
  if (!sheet && (IS_CLASSIC || props.footer !== undefined)) return <AntModal {...props} />;

  const {
    okText = 'OK',
    cancelText = 'Отмена',
    okType = 'primary',
    okButtonProps,
    cancelButtonProps,
    confirmLoading,
    onOk,
    onCancel,
    ...rest
  } = props;

  const cancelButton = (
    <AppButton {...cancelButtonProps} className={`rounded-[12px] ${cancelButtonProps?.className ?? ''}`} onClick={onCancel}>
      {cancelText}
    </AppButton>
  );
  const okButton = (
    <AppButton
      type={okType === 'danger' ? 'primary' : okType}
      danger={okType === 'danger' || undefined}
      loading={confirmLoading}
      {...okButtonProps}
      className={`rounded-[12px] ${okButtonProps?.className ?? ''}`}
      onClick={onOk}
    >
      {okText}
    </AppButton>
  );

  if (sheet) {
    const { open, title, children, footer, closable, mask, rootClassName, maskClosable = true, destroyOnHidden, afterClose } = rest;
    const dismiss = onCancel as (() => void) | undefined;
    const ownFooter = typeof footer === 'function' ? null : footer;
    return (
      // The grabber, the title and the buttons stay in place; only what is between them scrolls
      <Drawer
        open={open}
        onClose={dismiss}
        placement="bottom"
        rootClassName={rootClassName}
        closable={false}
        mask={mask ?? { closable: maskClosable }}
        destroyOnHidden={destroyOnHidden}
        afterOpenChange={(shown) => { if (!shown) afterClose?.(); }}
        aria-labelledby={titleId}
        styles={{
          wrapper: { height: 'auto' },
          section: { maxHeight: '92dvh', borderRadius: '24px 24px 0 0' },
          body: { display: 'flex', flexDirection: 'column', padding: 0 },
        }}
      >
        {/* A window that cannot be dismissed has nothing to pull */}
        {closable === false
          ? <div className="h-5 shrink-0" />
          : <SheetHandle close={() => { if (confirmLoading || !dismiss) return false; dismiss(); return true; }} />}
        <div id={titleId} className="shrink-0 px-4 text-base font-semibold">{title}</div>
        <div className="min-h-0 overflow-y-auto px-4">{children}</div>
        {/* Full width, one under another, the main action first */}
        <div className="flex shrink-0 flex-col gap-2 px-4 pt-3 pb-[calc(16px+env(safe-area-inset-bottom))]">
          {ownFooter !== undefined ? ownFooter : <>{okButton}{cancelButton}</>}
        </div>
      </Drawer>
    );
  }

  const footer = (
    <div className="flex flex-wrap justify-end gap-2">
      {cancelButton}
      {okButton}
    </div>
  );

  return <AntModal {...rest} onCancel={onCancel} footer={footer} />;
};

// Screens also call the static helpers: confirm follows the design, the others stay antd's
export const AppModal = Object.assign(AppModalBase, {
  confirm: confirmDialog,
  info: AntModal.info,
  success: AntModal.success,
  error: AntModal.error,
  warning: AntModal.warning,
  useModal: AntModal.useModal,
  destroyAll: AntModal.destroyAll,
});
