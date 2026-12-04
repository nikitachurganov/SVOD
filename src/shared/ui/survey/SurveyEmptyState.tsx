import type { ReactNode } from 'react';

interface SurveyEmptyStateProps {
  title: string;
  description?: ReactNode;
  /** One or two buttons that fit the state; leave out when there is nothing to do */
  actions?: ReactNode;
}

/** The one empty state of the survey tabs: a title, a short explanation and the action that fits */
export const SurveyEmptyState = ({ title, description, actions }: SurveyEmptyStateProps) => (
  <section className="survey-empty" aria-label={title}>
    <h2 className="survey-empty__title">{title}</h2>
    {description && <p className="survey-empty__text">{description}</p>}
    {actions && <div className="survey-empty__actions">{actions}</div>}
  </section>
);
