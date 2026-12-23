import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from './accordion';
import { Progress as ProgressBar } from './progress';
import { Fragment, useEffect, useRef, useState, type CSSProperties, type Key, type ReactNode } from 'react';
import { CircleAlert, CircleCheck, Inbox, Info, SearchX } from 'lucide-react';

interface Block { className?: string; style?: CSSProperties }
export function Empty({ description, children, className = '', style }: Block & { description?: ReactNode; children?: ReactNode }) {
  return <div className={'sv-empty-state ' + className} style={style}>
    <Inbox size={40} strokeWidth={1.4} aria-hidden />
    <div>{description ?? 'Нет данных'}</div>{children}
  </div>;
}

export function Result({ status, icon, title, subTitle, extra, children }: {
  status?: string; icon?: ReactNode; title?: ReactNode; subTitle?: ReactNode; extra?: ReactNode; children?: ReactNode;
}) {
  const Mark = status === '404' ? SearchX : status === 'success' ? CircleCheck : status === 'info' ? Info : CircleAlert;
  return <section className="sv-result" data-status={status}>
    {icon ?? <Mark size={52} strokeWidth={1.6} aria-hidden />}
    <h2>{title}</h2>{subTitle && <div>{subTitle}</div>}{children}
    {extra && <div className="sv-actions">{extra}</div>}
  </section>;
}

export function Progress({ percent, status, size }: { percent: number; status?: string; size?: 'small' }) {
  return <div className="sv-progress">
    <ProgressBar value={percent} aria-label="Использовано"
      className={size === 'small' ? 'h-1' : undefined}
      indicatorClassName={status === 'exception' ? 'bg-destructive' : undefined} />
  </div>;
}

type Detail = { key: Key; label: ReactNode; children: ReactNode };
export function Descriptions({ items }: { items: Detail[]; size?: string; column?: number }) {
  return <dl className="sv-descriptions">{items.map(item => <Fragment key={item.key}>
    <dt>{item.label}</dt><dd>{item.children}</dd>
  </Fragment>)}</dl>;
}

export function Statistic({ title, value, suffix, styles }: {
  title: ReactNode; value: ReactNode; suffix?: ReactNode; styles?: { title?: CSSProperties; content?: CSSProperties };
}) {
  return <div className="sv-statistic"><div style={styles?.title}>{title}</div>
    <strong style={styles?.content}>{value}{suffix}</strong></div>;
}

type Step = { title: ReactNode; key?: Key };
export function Steps({ current, items, className = '', style }: Block & { current: number; items: Step[]; size?: string }) {
  const active = useRef<HTMLLIElement>(null);
  useEffect(() => {
    const node = active.current;
    const list = node?.parentElement;
    if (node && list) list.scrollLeft = node.offsetLeft - (list.clientWidth - node.clientWidth) / 2;
  }, [current]);
  return <ol className={'sv-steps ' + className} style={style} aria-label="Этапы">
    {items.map(({ title }, i) => <li key={i} ref={i === current ? active : null} aria-current={i === current ? 'step' : undefined} data-done={i < current}>
      <span>{i + 1}</span>{title !== String(i + 1) && title}
    </li>)}
  </ol>;
}

export function Breadcrumb({ items, className, ...props }: Block & { items: Step[]; 'aria-label'?: string }) {
  return <nav className={className} aria-label="Навигация" {...props}><ol className="sv-crumbs">
    {items.map(({ key, title }, i) => <Fragment key={key ?? i}>
      {i > 0 && <li className="sv-breadcrumb-separator" aria-hidden>/</li>}
      <li className="sv-breadcrumb-item"><span className="sv-breadcrumb-link">{title}</span></li>
    </Fragment>)}
  </ol></nav>;
}

export interface CollapseProps extends Block {
  items?: (Detail & Block)[];
  classNames?: { header?: string; body?: string };
}

export function Collapse({ items, classNames, ...props }: CollapseProps) {
  return <Accordion type="multiple" {...props}>
    {items?.map(item => <AccordionItem key={item.key} value={String(item.key)} className={item.className}>
      <AccordionTrigger className={classNames?.header}>{item.label}</AccordionTrigger>
      <AccordionContent className={classNames?.body}>{item.children}</AccordionContent>
    </AccordionItem>)}
  </Accordion>;
}

export function Anchor({ items, direction, getContainer, targetOffset }: {
  items: (Step & { href: string })[]; direction: string; getContainer: () => HTMLElement | Window; targetOffset: number;
  affix?: boolean; replace?: boolean;
}) {
  const [active, setActive] = useState('');
  useEffect(() => {
    const root = getContainer();
    const update = () => {
      const top = root instanceof HTMLElement ? root.getBoundingClientRect().top : 0;
      const current = items.filter(item => {
        const node = document.getElementById(item.href.slice(1));
        return node && node.getBoundingClientRect().top <= top + targetOffset + 8;
      }).at(-1);
      setActive(current?.href ?? items[0]?.href);
    };
    update();
    root.addEventListener('scroll', update, { passive: true });
    return () => root.removeEventListener('scroll', update);
  }, [items, getContainer, targetOffset]);
  return <nav className="sv-anchor" aria-label="Разделы документа" data-direction={direction}>
    {items.map(({ key, href, title }) => <a key={key} href={href} aria-current={active === href ? 'location' : undefined}
      className="sv-anchor-link-title" onClick={e => {
        const node = document.getElementById(href.slice(1));
        if (!node) return;
        e.preventDefault();
        const root = getContainer();
        const top = root instanceof HTMLElement ? root.getBoundingClientRect().top : 0;
        root.scrollBy({ top: node.getBoundingClientRect().top - top - targetOffset });
        history.replaceState(history.state, '', href);
      }}>{title}</a>)}
  </nav>;
}
