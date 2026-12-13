import type { ReactNode } from 'react';

interface ProfileFeatureProps {
  icon: ReactNode;
  title: string;
  description: string;
  children?: ReactNode;
}

export const ProfileFeature = ({ icon, title, description, children }: ProfileFeatureProps) => (
  <div className="profile-page__feature">
    <span className="profile-page__feature-icon" aria-hidden="true">
      {icon}
    </span>
    <div className="profile-page__feature-text">
      <h4>{title}</h4>
      <p>{description}</p>
    </div>
    <div className="profile-page__feature-control">
      {children}
    </div>
  </div>
);
