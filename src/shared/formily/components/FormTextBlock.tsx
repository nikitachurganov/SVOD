import { SurveyText } from '../../ui/form-fill/SurveyText';

interface FormTextBlockProps {
  divider?: boolean;
  title?: string;
  text?: string;
}

/** Static content between questions: a greeting, an instruction, a section explanation */
export const FormTextBlock = ({ title, text, divider }: FormTextBlockProps) => {
  if (divider) return <hr className="app-form-divider" />;
  if (!title && !text) return null;

  return (
    <section className="app-form-text-block">
      {title ? <h3 className="app-form-text-block__title"><SurveyText>{title}</SurveyText></h3> : null}
      {text ? <p className="app-form-text-block__text"><SurveyText>{text}</SurveyText></p> : null}
    </section>
  );
};
