import { useEffect, useState, type ComponentType } from 'react';
import { Drawer } from 'antd';
import { AppModal as Modal } from '@/shared/ui/AppModal';
import { useMediaQuery } from '../../shared/hooks/useMediaQuery';
import { AppButton as Button } from '@/shared/ui/AppButton';
import { IS_CLASSIC } from '../../shared/config/design';
import { useAuth } from '../../shared/hooks/auth.hooks';
import { CompareDemo, PathDemo, RevertDemo } from './DesignUpdateDemos';
import './design-update.css';

/**
 * Bump the version when a next redesign should be announced again: everybody sees the new notice once.
 * The mark is kept per person, so a shared browser still shows it to each of them.
 */
const NOTICE_VERSION = 'v1';
const storageKey = (userId: string) => `svod.design-update-seen:${NOTICE_VERSION}:${userId}`;

const wasSeen = (userId: string): boolean => {
  try {
    return window.localStorage.getItem(storageKey(userId)) === '1';
  } catch {
    // Without storage the notice cannot be remembered: do not nag on every page load
    return true;
  }
};

const markSeen = (userId: string): void => {
  try {
    window.localStorage.setItem(storageKey(userId), '1');
  } catch {
    // The notice is simply shown again next time
  }
};

interface Slide {
  title: string;
  text: string;
  Demo: ComponentType<{ active: boolean }>;
}

const SLIDES: Slide[] = [
  {
    title: 'Опросы теперь исследования',
    text: 'Откройте исследование с главной: форма, аналитика, вопросы, ответы и настройки опроса собраны на одной странице.',
    Demo: PathDemo,
  },
  {
    title: 'Обновлённый внешний вид',
    text: 'Новое меню, главная и конструктор форм, светлая, тёмная и системная темы. Потяните ползунок, чтобы сравнить с прежним видом.',
    Demo: CompareDemo,
  },
  {
    title: 'Прежний вид можно вернуть',
    text: 'Откройте меню профиля и выберите «Старый дизайн». В прежнем виде в этом же меню есть переключатель «Новый дизайн».',
    Demo: RevertDemo,
  },
];

/**
 * Tells about the redesign on the first visit after it reached the person: a slider of three slides,
 * each with a short looped demo. It belongs to the new design only (the old one has nothing to announce),
 * and waits until the questionnaire of the onboarding is done, so two dialogs never stand on top of each other.
 */
export const DesignUpdateModal = () => {
  const { profile } = useAuth();
  const userId = profile?.id;
  // Closing remembers the notice at once; the state lets the dialog close before the page is touched again
  const [dismissed, setDismissed] = useState(false);
  const [index, setIndex] = useState(0);
  const isPhone = useMediaQuery('(max-width: 767px)');

  const onboardingBusy = profile?.onboarding?.needsSurvey ?? false;
  const open = !IS_CLASSIC && !!userId && !onboardingBusy && !dismissed && !wasSeen(userId);
  const last = index === SLIDES.length - 1;

  const close = () => {
    if (userId) markSeen(userId);
    setDismissed(true);
  };

  // Arrow keys flip the slides while the dialog is open (the splitter of the second slide keeps them for itself)
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') setIndex((current) => Math.min(SLIDES.length - 1, current + 1));
      else if (event.key === 'ArrowLeft') setIndex((current) => Math.max(0, current - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const title = 'Мы обновили СВОД';

  const footer = (
    <div className="du-footer">
      <div className="du-dots" role="group" aria-label="Слайды">
        {SLIDES.map((slide, position) => (
          <button
            key={slide.title}
            type="button"
            className="du-dot"
            aria-label={`${position + 1}. ${slide.title}`}
            aria-current={position === index}
            onClick={() => setIndex(position)}
          />
        ))}
      </div>
      <Button type="primary" onClick={last ? close : () => setIndex(index + 1)}>
        {last ? 'Понятно' : 'Далее'}
      </Button>
    </div>
  );

  const slides = (
    <div className="du-viewport">
      <div className="du-track" style={{ transform: `translateX(-${index * 100}%)` }}>
        {SLIDES.map(({ title: slideTitle, text, Demo }, position) => {
          const active = position === index;
          return (
            <section key={slideTitle} className="du-slide" aria-hidden={!active} inert={!active} aria-label={slideTitle}>
              {/* A new key restarts the demo from its first frame when its slide comes into view */}
              <Demo key={active ? 'on' : 'off'} active={active} />
              <div>
                <h3 className="du-slide__title">{slideTitle}</h3>
                <p className="du-slide__text">{text}</p>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );

  // On a phone the dialog is a sheet that comes up from the bottom, as tall as its content
  if (isPhone) {
    return (
      <Drawer
        open={open}
        onClose={close}
        placement="bottom"
        rootClassName="design-update-sheet"
        title={title}
        closable={{ placement: 'end', 'aria-label': 'Закрыть' }}
        styles={{ wrapper: { height: 'auto' } }}
        footer={footer}
      >
        {slides}
      </Drawer>
    );
  }

  return (
    <Modal open={open} onCancel={close} centered width={560} className="design-update-modal" title={title} footer={footer}>
      {slides}
    </Modal>
  );
};
