import { Fragment, useContext, useEffect, useId, useRef, useState, type ComponentType, type MouseEvent, type ReactNode } from 'react';
import { Controls, Description, DocsContext, Primary, Stories, Title, Unstyled, useOf } from '@storybook/addon-docs/blocks';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { componentDocs, type Example } from './component-docs/content';
import { StoryEnvironment } from './environment';
import { figmaDesignsFor } from './figma';
import './component-docs/docs.css';

type DocStory = ReturnType<typeof useOf<'story'>>['story'];
const sections = [
  ['properties', 'Свойства'], ['usage', 'Использование'], ['specs', 'Спецификация'],
  ['themes', 'Темы'], ['playground', 'Песочница'],
];

function scrollToSection(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault();
  event.stopPropagation();
  const { hash, ownerDocument } = event.currentTarget;
  const section = ownerDocument.getElementById(hash.slice(1));
  section?.scrollIntoView();
}

function frameSource(id: string, theme: 'light' | 'dark', args: Example['args']) {
  const search = new URLSearchParams({ id, viewMode: 'story', globals: 'theme:' + theme + ';docsSample:on' });
  if (args) {
    search.set('args', Object.entries(args).map(([key, value]) => key + ':' + (
      typeof value === 'boolean' ? '!' + value : value
    )).join(';'));
  }
  return './iframe.html?' + search;
}

function SampleFrame({ id, sample, theme = 'light' }: { id: string; sample: Example; theme?: 'light' | 'dark' }) {
  const title = sample.label + (theme === 'dark' ? ' · тёмная тема' : ' · светлая тема');
  return (
    <iframe
      title={title}
      className="component-docs__iframe"
      data-mobile={sample.args?.phoneSheet === true || undefined}
      loading="lazy"
      src={frameSource(id, theme, sample.args)}
      height={sample.frameHeight ?? 132}
    />
  );
}

function MatrixCell({ story, sample, column }: { story: DocStory; sample: Example; column?: Example }) {
  const context = useContext(DocsContext);
  const example = {
    ...sample,
    label: column ? sample.label + ' · ' + column.label : sample.label,
    args: { ...column?.args, ...sample.args },
  };
  const id = sample.story ? story.id.replace(/--.+$/, '--' + sample.story) : story.id;
  if (sample.frameHeight) return <SampleFrame id={id} sample={example} />;
  const selected = id === story.id ? story : context.storyById(id);
  // These examples use the story render function with fixed args. The playground owns live controls.
  const Render = selected.originalStoryFn as ComponentType<Record<string, unknown>>;
  return (
    <div className="component-docs__sample" data-docs-state={sample.state}>
      <Render {...selected.initialArgs} {...example.args} />
    </div>
  );
}

function MatrixScroll({ title, children }: { title?: string; children: ReactNode }) {
  const id = useId();
  const viewportRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  function updateEdges(viewport: HTMLDivElement) {
    const left = viewport.scrollLeft > 1;
    const right = viewport.scrollWidth - viewport.clientWidth - viewport.scrollLeft > 1;
    setEdges((current) => current.left === left && current.right === right ? current : { left, right });
  }

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const observer = new ResizeObserver(() => updateEdges(viewport));
    observer.observe(viewport);
    if (viewport.firstElementChild) observer.observe(viewport.firstElementChild);
    updateEdges(viewport);
    return () => observer.disconnect();
  }, []);

  function scroll(direction: -1 | 1) {
    const viewport = viewportRef.current;
    if (!viewport) return;
    viewport.scrollBy({ left: direction * viewport.clientWidth * 0.8 });
  }

  const scrollable = edges.left || edges.right;
  return (
    <>
      {(title || scrollable) && (
        <div className="component-docs__matrix-header">
          {title && <h3>{title}</h3>}
          {scrollable && (
            <div className="component-docs__scroll-actions" role="group" aria-label="Горизонтальная прокрутка">
              <button type="button" aria-controls={id} aria-label="Прокрутить влево" disabled={!edges.left} onClick={() => scroll(-1)}><ChevronLeft aria-hidden="true" size={16} /></button>
              <button type="button" aria-controls={id} aria-label="Прокрутить вправо" disabled={!edges.right} onClick={() => scroll(1)}><ChevronRight aria-hidden="true" size={16} /></button>
            </div>
          )}
        </div>
      )}
      <div id={id} ref={viewportRef} className="component-docs__scroll" role="region" aria-label={title ?? 'Матрица свойств'}
        tabIndex={scrollable ? 0 : undefined} onScroll={(event) => updateEdges(event.currentTarget)}>
        {children}
      </div>
    </>
  );
}

export function ComponentDocs() {
  const { story } = useOf('story', ['story']);
  const id = story.id.split('--')[0];
  const doc = componentDocs[id];
  const hasControls = Object.values(story.argTypes).some((arg) => arg.control && !arg.table?.disable);

  if (!doc) {
    return <><Title /><Description /><Primary /><Stories title="Примеры использования" includePrimary={false} /></>;
  }

  const theme = doc.theme ?? { label: 'Пример', frameHeight: 132 };
  const designs = figmaDesignsFor(story.id);
  return (
    <article className="component-docs">
      <Title />
      <Description />
      <Unstyled>
        <nav className="component-docs__index" aria-label="На этой странице">
          {sections.map(([anchor, title]) => <a key={anchor} href={'#' + anchor} onClick={scrollToSection}>{title}</a>)}
          {designs.map(({ name, url }) => <a key={url} href={url} title={name} target="_blank" rel="noreferrer">Figma ↗</a>)}
        </nav>
      </Unstyled>

      <h2 id="properties">Свойства</h2>
      <Unstyled>
        <StoryEnvironment theme="light" documentTheme={false}>
          <div className="component-docs__matrices">
          {doc.matrices.map(({ title, rows, columns }) => (
            <section key={title ?? 'default'} className="component-docs__matrix">
              <MatrixScroll title={title}>
                <table>
                  <thead><tr>
                    <th scope="col">Состояние или вариант</th>
                    {columns ? columns.map((col) => <th scope="col" key={col.label}>{col.label}</th>) : <th scope="col">Пример</th>}
                  </tr></thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.label}>
                        <th scope="row">{row.label}</th>
                        {columns ? columns.map((col) => <td key={col.label}><MatrixCell story={story} sample={row} column={col} /></td>) :
                          <td><MatrixCell story={story} sample={row} /></td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </MatrixScroll>
            </section>
          ))}
          </div>
        </StoryEnvironment>
      </Unstyled>

      <h2 id="usage">Использование</h2>
      {doc.usage.map((rule) => <p key={rule}>{rule}</p>)}

      <h2 id="specs">Спецификация</h2>
      <Unstyled>
        <div className="component-docs__scroll">
          <dl className="component-docs__specs">
            {doc.specs.map(([name, value]) => (
              <Fragment key={name}><dt>{name}</dt><dd>{value}</dd></Fragment>
            ))}
          </dl>
        </div>
      </Unstyled>

      <h2 id="themes">Светлая и тёмная темы</h2>
      <Unstyled>
        <div className="component-docs__themes">
          <figure data-color-mode="light">
            <figcaption>Светлая</figcaption><SampleFrame id={story.id} sample={theme} />
          </figure>
          <figure data-color-mode="dark">
            <figcaption>Тёмная</figcaption><SampleFrame id={story.id} sample={theme} theme="dark" />
          </figure>
        </div>
      </Unstyled>

      <h2 id="playground">Песочница</h2>
      <Primary />
      {hasControls && <Controls />}
      <Stories title="Отдельные примеры" includePrimary={false} />
    </article>
  );
}
