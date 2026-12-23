import type { ReactNode, RefObject } from 'react';
import { Steps } from '@/components/ui/display';

import logoUrl from '../../../assets/logo.svg';

export interface FormFillWizardLayoutProps {
  contentRef?: RefObject<HTMLDivElement | null>;
  notification?: ReactNode;
  pageIndex?: number;
  pageCount?: number;
  pageTitle?: string;
  showSteps?: boolean;
  children: ReactNode;
  actions?: ReactNode;
  /** A small control at the right end of the button row (the «about the platform» button) */
  info?: ReactNode;
  /** A top bar with the service logo; the page number and title move into it from the body */
  branded?: boolean;
}

export const FormFillWizardLayout = ({
  contentRef,
  notification,
  pageIndex,
  pageCount = 1,
  pageTitle,
  showSteps = false,
  children,
  actions,
  info,
  branded = false,
}: FormFillWizardLayoutProps) => {
  const showProgress =
    pageCount > 1 && pageIndex !== undefined && pageIndex >= 0;
  const progressText = showProgress
    ? `Страница ${pageIndex! + 1} из ${pageCount}${pageTitle ? ` — ${pageTitle}` : ''}`
    : null;

  return (
    <div className="app-form-fill">
      {branded && (
        <header className="app-form-fill__header">
          <div className="app-form-fill__header-inner">
            <img src={logoUrl} alt="СВОД" className="app-form-fill__logo" />
            {progressText && <p className="app-form-fill__header-page">{progressText}</p>}
          </div>
        </header>
      )}
      <div className="app-form-fill__body" ref={contentRef}>
        <div className="app-form-fill__inner">
          {notification}
          {showProgress && !branded && (
            <div className="app-form-fill__progress">
              <p className="app-form-fill__progress-label">{progressText}</p>
              {showSteps && (
                <Steps
                  size="small"
                  current={pageIndex}
                  items={Array.from({ length: pageCount }, (_, i) => ({
                    title: `${i + 1}`,
                  }))}
                  className="app-form-fill__steps"
                />
              )}
            </div>
          )}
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
