import { createRoot } from 'react-dom/client';
import { Modal as AntModal, type ModalFuncProps } from 'antd';
import { IS_CLASSIC } from '../config/design';
import { ConfirmDialog } from './AppConfirm';

/** Modal.confirm: antd's in the production design, a shadcn AlertDialog in the new one */
export const confirmDialog = (config: ModalFuncProps): { destroy: () => void } => {
  if (IS_CLASSIC) return AntModal.confirm(config);

  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  let destroyed = false;
  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    root.unmount();
    host.remove();
  };
  root.render(<ConfirmDialog config={config} onClosed={destroy} />);
  return { destroy };
};
