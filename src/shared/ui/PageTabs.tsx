import type { ReactNode } from 'react';
import { Tabs, TabsList, TabsTrigger, type TabsSize } from '@/components/ui/tabs';
import { IS_CLASSIC } from '../config/design';

interface PageTab<T extends string> {
  key: T;
  label: string;
  /** A number next to the label, for example the requests waiting for an answer */
  count?: number;
}

interface Props<T extends string> {
  size?: TabsSize;
  tabs: PageTab<T>[];
  value: T;
  onChange: (key: T) => void;
  'aria-label': string;
  /** The classic design draws the count its own way */
  renderClassicLabel?: (tab: PageTab<T>) => ReactNode;
  /** Ordinary underlined tabs in the new design as well */
  underlined?: boolean;
}

/**
 * The sections of a page (team, settings, admin). The new design shows them as shadcn tabs-buttons,
 * the production design keeps its underlined tabs.
 */
export function PageTabs<T extends string>({ size, tabs, value, onChange, renderClassicLabel, underlined, ...props }: Props<T>) {
  if (IS_CLASSIC) {
    return (
      <div className="registry-page__tabs" role="tablist" aria-label={props['aria-label']}>
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={value === tab.key}
            style={size ? { height: { small: 36, middle: 44, large: 64 }[size] } : undefined}
            className={`registry-page__tab${value === tab.key ? ' registry-page__tab--active' : ''}`}
            onClick={() => onChange(tab.key)}
          >
            {renderClassicLabel ? renderClassicLabel(tab) : tab.label}
          </button>
        ))}
      </div>
    );
  }
  return (
    <Tabs value={value} onValueChange={(next) => onChange(next as T)} className="sv-ui pb-4">
      <TabsList size={size} aria-label={props['aria-label']} variant={underlined ? 'line' : 'plate'}>
        {tabs.map((tab) => (
          <TabsTrigger key={tab.key} value={tab.key}>
            {tab.label}
            {tab.count ? (
              <span className="flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground">{tab.count}</span>
            ) : null}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
