import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Form } from '@/components/ui/fields/form';
import { Radio } from '@/components/ui/fields/choices';
import { AppModal as Modal } from '@/shared/ui/AppModal';
import { AppButton as Button } from '@/shared/ui/AppButton';
import {
  dismissOnboardingSurvey,
  submitOnboardingSurvey,
  updateTourState,
} from '../../shared/api/onboarding.api';
import { useAuth } from '../../shared/hooks/auth.hooks';
import { useNotifications } from '../../shared/context/notifications.context';
import type { TourStatus } from '../../types/profile';
import { useTour } from '../tour/useTour';
import {
  OCCUPATION_OPTIONS,
  OTHER_VALUE,
  PURPOSE_OPTIONS,
  SOURCE_OPTIONS,
  type ChoiceOption,
} from './onboardingOptions';
import './OnboardingGate.css';

interface SurveyFormValues {
  occupation: string;
  occupationOther?: string;
  purpose: string;
  purposeOther?: string;
  source: string;
  sourceOther?: string;
}

const OTHER_MAX_LENGTH = 200;

const otherRules = [{ max: OTHER_MAX_LENGTH, message: `Не более ${OTHER_MAX_LENGTH} символов` }];

interface SurveyStep {
  name: 'occupation' | 'purpose' | 'source';
  otherName: 'occupationOther' | 'purposeOther' | 'sourceOther';
  question: string;
  options: ChoiceOption[];
  otherPlaceholder: string;
}

/** One question per screen: the lists are long, and one answer is chosen in each */
const STEPS: SurveyStep[] = [
  {
    name: 'occupation',
    otherName: 'occupationOther',
    question: 'В какой роли вы планируете использовать СВОД?',
    options: OCCUPATION_OPTIONS,
    otherPlaceholder: 'Уточните вашу роль',
  },
  {
    name: 'purpose',
    otherName: 'purposeOther',
    question: 'Для чего вы хотите создать первый опрос?',
    options: PURPOSE_OPTIONS,
    otherPlaceholder: 'Уточните, для чего',
  },
  {
    name: 'source',
    otherName: 'sourceOther',
    question: 'Где вы впервые узнали о СВОД?',
    options: SOURCE_OPTIONS,
    otherPlaceholder: 'Уточните, где именно',
  },
];

interface SurveyFormProps {
  dismissible: boolean;
  saving: boolean;
  onSubmit: (values: SurveyFormValues) => void;
  onDismiss: () => void;
}

/** The questionnaire itself; mounted with the modal, so its form instance is always connected */
const SurveyForm = ({ dismissible, saving, onSubmit, onDismiss }: SurveyFormProps) => {
  const [form] = Form.useForm<SurveyFormValues>();
  const [stepIndex, setStepIndex] = useState(0);
  const values = Form.useWatch([], form) as Partial<SurveyFormValues> | undefined;

  const step = STEPS[stepIndex];
  const isLast = stepIndex === STEPS.length - 1;

  const handleNext = async () => {
    try {
      await form.validateFields([step.name, step.otherName]);
    } catch {
      return;
    }
    if (isLast) {
      // Hidden steps keep their values, so the whole form is sent at once
      onSubmit(form.getFieldsValue(true) as SurveyFormValues);
      return;
    }
    setStepIndex(stepIndex + 1);
  };

  return (
    <Form form={form} layout="vertical" requiredMark={false}>
      <div className="onboarding-modal__progress" aria-hidden="true">
        {STEPS.map((item, index) => (
          <span
            key={item.name}
            className={`onboarding-modal__progress-bar${index <= stepIndex ? ' is-done' : ''}`}
          />
        ))}
      </div>
      <div className="onboarding-modal__step">
        Вопрос {stepIndex + 1} из {STEPS.length}
      </div>

      {STEPS.map((item, index) => (
        <div key={item.name} hidden={index !== stepIndex}>
          <Form.Item
            name={item.name}
            label={<span className="onboarding-modal__question">{item.question}</span>}
            rules={[{ required: true, message: 'Выберите один вариант' }]}
          >
            <Radio.Group className="onboarding-modal__radios">
              {item.options.map((option) => (
                <Radio key={option.value} value={option.value}>
                  {option.label}
                </Radio>
              ))}
            </Radio.Group>
          </Form.Item>
          {values?.[item.name] === OTHER_VALUE && (
            <Form.Item name={item.otherName} rules={otherRules}>
              <Input
                maxLength={OTHER_MAX_LENGTH}
                placeholder={item.otherPlaceholder}
                autoFocus
                onKeyDown={(event) => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); void handleNext(); } }}
              />
            </Form.Item>
          )}
        </div>
      ))}

      <div className="onboarding-modal__actions">
        {dismissible && stepIndex === 0 && (
          <Button onClick={onDismiss} disabled={saving}>
            Заполню позже
          </Button>
        )}
        {stepIndex > 0 && (
          <Button onClick={() => setStepIndex(stepIndex - 1)} disabled={saving}>
            Назад
          </Button>
        )}
        <Button type="primary" loading={saving} onClick={() => void handleNext()}>
          {isLast ? 'Готово' : 'Далее'}
        </Button>
      </div>
    </Form>
  );
};

/**
 * After sign-up: asks in what role the service is used, what the first survey is for and where the
 * person heard of СВОД, then offers the guided tour.
 * A new person has to answer; accounts that predate the questionnaire may close it.
 */
export const OnboardingGate = ({ onVisibilityChange }: { onVisibilityChange: (open: boolean) => void }) => {
  const { profile, refreshProfile } = useAuth();
  const { notifyError } = useNotifications();
  const { start: startTour } = useTour();

  const [phase, setPhase] = useState<'survey' | 'offer' | 'done'>('survey');
  const [saving, setSaving] = useState(false);

  const onboarding = profile?.onboarding;
  const dismissible = onboarding?.dismissible ?? false;
  const surveyOpen = phase === 'survey' && !!onboarding?.needsSurvey;
  const offerOpen = phase === 'offer';
  const visible = surveyOpen || offerOpen;
  useEffect(() => onVisibilityChange(visible), [onVisibilityChange, visible]);

  const handleSubmit = async (values: SurveyFormValues) => {
    setSaving(true);
    try {
      await submitOnboardingSurvey(values);
      // The offer replaces the questionnaire in the same place: no flicker between the two
      setPhase('offer');
      await refreshProfile();
    } catch {
      notifyError('Не удалось сохранить ответы', 'Попробуйте ещё раз');
    } finally {
      setSaving(false);
    }
  };

  const handleDismiss = async () => {
    setSaving(true);
    try {
      await dismissOnboardingSurvey();
      setPhase('done');
      await refreshProfile();
    } catch {
      notifyError('Не удалось закрыть анкету', 'Попробуйте ещё раз');
    } finally {
      setSaving(false);
    }
  };

  const handleTourAnswer = async (status: TourStatus) => {
    setPhase('done');
    // «Позже» changes nothing: the tour stays available from the menu
    if (status === 'pending') return;
    if (status === 'accepted') {
      await startTour();
      return;
    }
    try {
      await updateTourState(status);
      await refreshProfile();
    } catch {
      notifyError('Не удалось сохранить выбор', 'Обучение можно запустить позже из меню профиля');
    }
  };

  return (
    <>
      <Modal
        open={surveyOpen}
        title="Расскажите о себе"
        footer={null}
        width={560}
        closable={dismissible}
        maskClosable={false}
        keyboard={dismissible}
        onCancel={() => void handleDismiss()}
        className="onboarding-modal"
      >
        <p className="onboarding-modal__lead">
          Три коротких вопроса помогут нам сделать сервис удобнее. Ответы используются только для
          улучшения СВОД и не передаются третьим лицам.
        </p>

        <SurveyForm
          dismissible={dismissible}
          saving={saving}
          onSubmit={(values) => void handleSubmit(values)}
          onDismiss={() => void handleDismiss()}
        />
      </Modal>

      <Modal
        open={offerOpen}
        title="Хотите пройти обучение?"
        footer={null}
        width={480}
        closable={false}
        maskClosable={false}
        keyboard={false}
        className="onboarding-modal"
      >
        <p className="onboarding-modal__lead">
          За несколько минут покажем весь путь: создадим проект и опрос, опубликуем его, получим
          тестовые ответы и разберём аналитику.
        </p>
        <div className="onboarding-modal__actions">
          <Button onClick={() => void handleTourAnswer('declined')}>Не нужно</Button>
          <Button onClick={() => void handleTourAnswer('pending')}>Позже</Button>
          <Button type="primary" onClick={() => void handleTourAnswer('accepted')}>
            Пройти обучение
          </Button>
        </div>
      </Modal>
    </>
  );
};
