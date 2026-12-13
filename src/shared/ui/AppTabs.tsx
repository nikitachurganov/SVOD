import { useState, type ReactNode } from 'react';
import { Tabs as AntTabs } from 'antd';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { IS_CLASSIC } from '../config/design';

export interface AppTabItem {
  key: string;
  label: ReactNode;
  /** The panel under the tabs; leave out when the page draws the content itself */
  children?: ReactNode;
  disabled?: boolean;
}

interface AppTabsProps {
  items: AppTabItem[];
  activeKey?: string;
  defaultActiveKey?: string;
  onChange?: (key: string) => void;
  className?: string;
  variant?: 'plate' | 'line';
}

/**
 * The new design uses shadcn tabs. The classic design uses underlined antd tabs.
 */
export const AppTabs = ({ items, activeKey, defaultActiveKey, onChange, className, variant }: AppTabsProps) => {
  const [inner, setInner] = useState(defaultActiveKey ?? items[0]?.key ?? '');

  if (IS_CLASSIC) {
    return (
      <AntTabs
        className={className}
        items={items}
        activeKey={activeKey}
        defaultActiveKey={defaultActiveKey}
        onChange={onChange}
      />
    );
  }

  const value = activeKey ?? inner;
  const withPanels = items.some((item) => item.children !== undefined);
  return (
    <Tabs
      value={value}
      onValueChange={(next) => {
        setInner(next);
        onChange?.(next);
      }}
      className={['sv-ui', className].filter(Boolean).join(' ')}
    >
      <TabsList variant={variant}>
        {items.map((item) => (
          <TabsTrigger key={item.key} value={item.key} disabled={item.disabled}>
            {item.label}
          </TabsTrigger>
        ))}
      </TabsList>
      {withPanels &&
        items.map((item) => (
          <TabsContent key={item.key} value={item.key} className="pt-4">
            {item.children}
          </TabsContent>
        ))}
    </Tabs>
  );
};
