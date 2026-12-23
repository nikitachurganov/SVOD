import { createRoot } from 'react-dom/client';
import { ConfirmDialog } from './AppConfirm';
import type { ConfirmOptions } from './confirmHelpers';

export const confirmDialog = (config: ConfirmOptions): { destroy: () => void } => {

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
