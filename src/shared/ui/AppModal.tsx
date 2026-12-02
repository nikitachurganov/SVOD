import type { ComponentProps } from 'react';
import { Modal as AntModal } from 'antd';
import { IS_CLASSIC } from '../config/design';
import { AppButton } from './AppButton';
import { confirmDialog } from './confirmDialog';

/**
 * The dialog of the whole app. It takes antd's props, so a screen only changes its import.
 * The production design (IS_CLASSIC) keeps antd's dialog as is. In the new design the default
 * OK / Cancel footer is drawn with the shadcn buttons; a screen's own `footer` is left untouched.
 */
export type AppModalProps = ComponentProps<typeof AntModal>;

const AppModalBase = (props: AppModalProps) => {
  if (IS_CLASSIC || props.footer !== undefined) return <AntModal {...props} />;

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

  const footer = (
    <div className="flex flex-wrap justify-end gap-2">
      <AppButton {...cancelButtonProps} onClick={onCancel}>
        {cancelText}
      </AppButton>
      <AppButton
        type={okType === 'danger' ? 'primary' : okType}
        danger={okType === 'danger' || undefined}
        loading={confirmLoading}
        {...okButtonProps}
        onClick={onOk}
      >
        {okText}
      </AppButton>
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
