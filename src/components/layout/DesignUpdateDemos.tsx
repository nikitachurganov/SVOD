import { useEffect, useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';

/**
 * The three looped demos of the «Мы обновили СВОД» dialog. They are drawings of the interface made of
 * plain markup (design-update.css), so they follow the theme. A demo restarts when its slide becomes
 * the active one (the dialog gives it a new key) and stands still while the slide is out of sight.
 */

interface DemoProps {
  active: boolean;
}

const NAV = ['Главная', 'Исследования', 'Проекты', 'Участники'] as const;

const SURVEYS = [
  { name: 'Опыт доставки', answers: 12 },
  { name: 'Оценка нового меню', answers: 8 },
  { name: 'NPS после покупки', answers: 31 },
] as const;

const Cursor = () => (
  <span className="du-cursor" aria-hidden="true">
    <svg viewBox="0 0 16 16">
      <path d="M2 1l11 6.5-5 1.3-2.6 4.7z" fill="#fff" stroke="#111" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  </span>
);

/** The drawn application in the new or in the previous design; `children` is the page, a list of studies by default */
const MiniApp = ({
  variant,
  activeNav = 'Главная',
  children,
}: {
  variant: 'old' | 'new';
  activeNav?: (typeof NAV)[number];
  children?: ReactNode;
}) => (
  <div className={`du-app du-app--${variant}`}>
    <aside className="du-app__side">
      <div className="du-app__brand"><i />Команда</div>
      {NAV.map((item) => (
        <span key={item} className={`du-app__nav${item === activeNav ? ' is-active' : ''}`}>{item}</span>
      ))}
      <div className="du-app__me"><i>БА</i>Анна</div>
    </aside>
    <main className="du-app__main">
      <div className="du-app__crumbs">Главная</div>
      {children ?? (
        <>
          <div className="du-app__top">
            <h4>Недавние исследования</h4>
            <span className="du-app__btn">Новое исследование</span>
          </div>
          {SURVEYS.map((survey) => (
            <div key={survey.name} className="du-app__row">
              <span>{survey.name}</span>
              <em className="du-app__tag">Открыт</em>
              <small>{survey.answers}</small>
            </div>
          ))}
        </>
      )}
    </main>
  </div>
);

const demoClass = (name: string, active: boolean) => `du-demo du-${name}${active ? '' : ' is-paused'}`;

/** 1. From the home page to the page of a study: the cursor opens the first study, the page opens with its tabs */
export const PathDemo = ({ active }: DemoProps) => (
  <div className={demoClass('path', active)} role="img" aria-label="Анимация: с главной страницы открывается исследование, на его странице переключается вкладка «Аналитика»">
    <div className="du-screen" aria-hidden="true">
      <div className="du-camera">
        <div className="du-path__scene du-path__home">
          <MiniApp variant="new" activeNav="Главная" />
        </div>
        <div className="du-path__scene du-path__study">
          <MiniApp variant="new" activeNav="Исследования">
            <div className="du-study__head">
              <span className="du-study__back">←</span>
              <h4>Опыт доставки</h4>
              <em className="du-app__tag">Открыт</em>
            </div>
            <div className="du-study__tabs">
              <span className="is-on">Форма</span>
              <span>Аналитика</span>
              <span>Вопросы</span>
              <span>Ответы (12)</span>
              <span>Настройки</span>
            </div>
            <div className="du-study__panels">
              <div className="du-study__panel du-study__panel--form">
                <div className="du-study__q">Удобна ли доставка?<small>Один вариант</small></div>
                <div className="du-study__q">Что можно улучшить?<small>Развёрнутый ответ</small></div>
              </div>
              <div className="du-study__panel du-study__panel--stats">
                <div className="du-study__stat">Удобна ли доставка?<span className="du-study__bar"><i style={{ width: '72%' }} /></span><small>72%</small></div>
                <div className="du-study__stat">Рекомендуют друзьям<span className="du-study__bar"><i style={{ width: '54%' }} /></span><small>54%</small></div>
              </div>
            </div>
          </MiniApp>
        </div>
        <Cursor />
      </div>
    </div>
  </div>
);

/** 2. The splitter: the previous design on the left, the new one on the right; it sweeps by itself until it is dragged */
export const CompareDemo = ({ active }: DemoProps) => {
  const screenRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  const dragging = useRef(false);

  const setPosition = (percent: number) => {
    const next = Math.min(96, Math.max(4, percent));
    screenRef.current?.style.setProperty('--du-pos', `${next}%`);
    handleRef.current?.setAttribute('aria-valuenow', String(Math.round(next)));
  };

  // Sweeps to and fro to show the idea; whoever touches the splitter takes it over
  useEffect(() => {
    if (!active || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      if (touched.current) return;
      setPosition(50 + 38 * Math.sin(((now - start) / 6500) * Math.PI * 2));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active]);

  const moveTo = (event: PointerEvent<HTMLDivElement>) => {
    const box = screenRef.current?.getBoundingClientRect();
    if (box && box.width > 0) setPosition(((event.clientX - box.left) / box.width) * 100);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    touched.current = true;
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    moveTo(event);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    // The dialog flips its slides with the same keys: here they move the splitter
    event.stopPropagation();
    event.preventDefault();
    touched.current = true;
    const current = Number(handleRef.current?.getAttribute('aria-valuenow') ?? 50);
    setPosition(current + (event.key === 'ArrowRight' ? 5 : -5));
  };

  return (
    <div className={demoClass('compare', active)}>
      <div
        ref={screenRef}
        className="du-screen"
        onPointerDown={onPointerDown}
        onPointerMove={(event) => dragging.current && moveTo(event)}
        onPointerUp={() => { dragging.current = false; }}
        onPointerCancel={() => { dragging.current = false; }}
      >
        <div className="du-compare__layer du-compare__layer--old" aria-hidden="true">
          <MiniApp variant="old" />
          <span className="du-compare__chip">Было</span>
        </div>
        <div className="du-compare__layer du-compare__layer--new" aria-hidden="true">
          <MiniApp variant="new" />
          <span className="du-compare__chip">Стало</span>
        </div>
        <div
          ref={handleRef}
          className="du-compare__handle"
          role="slider"
          tabIndex={0}
          aria-label="Сравнение прежнего и нового вида"
          aria-valuemin={4}
          aria-valuemax={96}
          aria-valuenow={50}
          onKeyDown={onKeyDown}
        />
      </div>
    </div>
  );
};

/** 3. How to go back: the profile menu, «Старый дизайн» is chosen, the previous design returns */
export const RevertDemo = ({ active }: DemoProps) => (
  <div className={demoClass('revert', active)} role="img" aria-label="Анимация: в меню профиля выбирается «Старый дизайн», и возвращается прежний вид">
    <div className="du-screen" aria-hidden="true">
      <div className="du-camera">
        <MiniApp variant="new" activeNav="Главная" />
        <div className="du-revert__old">
          <MiniApp variant="old" activeNav="Главная" />
        </div>
        <div className="du-menu">
          <div className="du-menu__item">Профиль</div>
          <div className="du-menu__item">Тарифы</div>
          <div className="du-menu__item du-menu__item--design">↶ Старый дизайн</div>
          <div className="du-menu__item">Выйти</div>
        </div>
        <Cursor />
      </div>
    </div>
  </div>
);
