import type { ReactNode, RefObject } from 'react';

import logoUrl from '../../../assets/logo.svg';
import './form-fill.css';

export interface FormFillWizardLayoutProps {
  contentRef?: RefObject<HTMLDivElement | null>;
  notification?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  headerActions?: ReactNode;
  branded?: boolean;
}

export const FormFillWizardLayout = ({
  contentRef,
  notification,
  children,
  actions,
  headerActions,
  branded = false,
}: FormFillWizardLayoutProps) => {
  return (
    <div className="app-form-fill">
      {branded && (
        <header className="app-form-fill__header">
          <div className="app-form-fill__header-inner">
            <img src={logoUrl} alt="СВОД" className="app-form-fill__logo" />
            {headerActions}
          </div>
        </header>
      )}
      <div className="app-form-fill__body" ref={contentRef}>
        <div className="app-form-fill__inner">
          {notification}
          {children}
        </div>
      </div>
      {actions ? (
        <div className="app-form-fill__actions">
          <div className="app-form-fill__actions-inner">
            {actions}
          </div>
        </div>
      ) : null}
    </div>
  );
};
