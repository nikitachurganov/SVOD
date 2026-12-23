import type { ReactNode, RefObject } from 'react';

import logoUrl from '../../../assets/logo.svg';

export interface FormFillWizardLayoutProps {
  contentRef?: RefObject<HTMLDivElement | null>;
  notification?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  /** A small control at the right end of the button row (the «about the platform» button) */
  info?: ReactNode;
  branded?: boolean;
}

export const FormFillWizardLayout = ({
  contentRef,
  notification,
  children,
  actions,
  info,
  branded = false,
}: FormFillWizardLayoutProps) => {
  return (
    <div className="app-form-fill">
      {branded && (
        <header className="app-form-fill__header">
          <div className="app-form-fill__header-inner">
            <img src={logoUrl} alt="СВОД" className="app-form-fill__logo" />
          </div>
        </header>
      )}
      <div className="app-form-fill__body" ref={contentRef}>
        <div className="app-form-fill__inner">
          {notification}
          {children}
        </div>
      </div>
      {actions || info ? (
        <div className="app-form-fill__actions">
          <div className="app-form-fill__actions-inner">
            {actions}
            {info ? <div className="app-form-fill__info">{info}</div> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
};
