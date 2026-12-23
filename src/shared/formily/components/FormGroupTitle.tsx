import { SurveyText } from '../../ui/form-fill/SurveyText';

interface FormGroupTitleProps {
  title?: string;
  description?: string;
}

export const FormGroupTitle = ({ title, description }: FormGroupTitleProps) => {
  if (!title && !description) return null;

  return (
    <header className="app-question-group">
      {title && <h3><SurveyText>{title}</SurveyText></h3>}
      {description && <p className="sv-form-extra"><SurveyText>{description}</SurveyText></p>}
    </header>
  );
};
