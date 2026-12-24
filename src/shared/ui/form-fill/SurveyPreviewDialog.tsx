import { Suspense, type ReactNode } from 'react';
import { AppModal } from '../AppModal';
import { PublicFormSkeleton } from '../skeletons/PageSkeletons';
import './form-fill.css';

interface SurveyPreviewDialogProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function SurveyPreviewDialog({ open, onClose, children }: SurveyPreviewDialogProps) {
  return (
    <AppModal
      open={open}
      footer={null}
      width={1000}
      className="survey-preview-modal p-0"
      title={null}
      closable={false}
      styles={{ container: { overflow: 'hidden' }, body: { padding: 0 } }}
      onCancel={onClose}
    >
      <Suspense fallback={<PublicFormSkeleton embedded />}>{children}</Suspense>
    </AppModal>
  );
}
