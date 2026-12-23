import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { MessageInput } from '@/components/ui/message-input';
import { AiConsentPopover } from '@/shared/ui/survey/AiConsentPopover';

function ConsentDemo() {
  const [open, setOpen] = useState(true);
  const [text, setText] = useState('Какие главные выводы по результатам опроса?');
  return (
    <div style={{ maxWidth: 340, margin: 'clamp(0px, 100dvh - 160px, 420px) auto 0' }}>
      <MessageInput value={text} onChange={setText} placeholder="Спросите об ответах опроса"
        onSend={() => setOpen(true)}
        renderSendButton={button => (
          <AiConsentPopover open={open} onCancel={() => setOpen(false)}
            onConfirm={() => { setOpen(false); setText(''); }}>
            {button}
          </AiConsentPopover>
        )} />
    </div>
  );
}

const meta = {
  title: 'Overlays/AiConsentPopover',
  id: 'overlays-aiconsentpopover',
  component: ConsentDemo,
  tags: ['autodocs'],
  parameters: {
    sourceFiles: ['src/shared/ui/survey/AiConsentPopover.tsx'],
    docs: { description: { component: 'Кнопка «Продолжить» всегда активна. Без отметки появляется ошибка и фокус переходит на чекбокс. Пример работает локально и не передаёт данные.' } },
  },
} satisfies Meta<typeof ConsentDemo>;

export default meta;
export const Default: StoryObj<typeof meta> = { name: 'AiConsentPopover' };
