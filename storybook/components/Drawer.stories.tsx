import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Drawer } from '@/components/ui/drawer';

const meta = {
  title: 'Overlays/Drawer',
  id: 'overlays-drawer',
  component: Drawer,
  tags: ['autodocs'],
  parameters: {
    sourceFiles: ['src/components/ui/drawer.tsx'],
    docs: { description: { component: 'Парящая боковая панель с отступом 16 px от краёв экрана. На узком экране ширина ограничена доступным местом.' } },
  },
} satisfies Meta<typeof Drawer>;

export default meta;

export const Default: StoryObj<typeof meta> = {
  name: 'Drawer',
  args: { size: 400, title: 'Клиентский опыт' },
  render: function Example(args) {
    const [open, setOpen] = useState(false);
    return <>
      <Button onClick={() => setOpen(true)}>Открыть справку</Button>
      <Drawer {...args} open={open} onClose={() => setOpen(false)}>
        Оцените впечатления клиентов после покупки или обращения в поддержку.
      </Drawer>
    </>;
  },
};
