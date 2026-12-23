import { IS_CLASSIC } from '../config/design';
import { useState, type ReactNode } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger, type TabsSize } from '@/components/ui/tabs';

export interface AppTabItem {
  key: string;
  label: ReactNode;
  /** The panel under the tabs; leave out when the page draws the content itself */
  children?: ReactNode;
  disabled?: boolean;
}

interface AppTabsProps {
  activationMode?: 'automatic' | 'manual';
  size?: TabsSize;
  items: AppTabItem[];
  activeKey?: string;
  defaultActiveKey?: string;
  onChange?: (key: string) => void;
  className?: string;
  variant?: 'plate' | 'line';
}

export const AppTabs = ({ size, items, activeKey, defaultActiveKey, onChange, className, variant, activationMode }: AppTabsProps) => {
  const [inner, setInner] = useState(defaultActiveKey ?? items[0]?.key ?? '');


  const value = activeKey ?? inner;
  const withPanels = items.some((item) => item.children !== undefined);
  return (
    <Tabs
      activationMode={activationMode}
      value={value}
      onValueChange={(next) => {
        setInner(next);
        onChange?.(next);
      }}
      className={['sv-ui', className].filter(Boolean).join(' ')}
    >
      <TabsList size={size} variant={variant ?? (IS_CLASSIC ? 'line' : undefined)}>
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
