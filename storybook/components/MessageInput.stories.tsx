import { useEffect, useRef, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { X } from 'lucide-react';
import { MessageInput } from '@/components/ui/message-input';
import { IconButton } from '@/components/ui/icon-button';
import { figmaDesignsFor } from '../figma';

function Preview({ file, remove }: { file: File; remove: () => void }) {
  const media = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const src = URL.createObjectURL(file);
    media.current?.querySelector('img, video')?.setAttribute('src', src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return <div ref={media} className="relative">
    {file.type.startsWith('video/')
      ? <video className="size-20 rounded-lg object-cover" controls />
      : <img className="size-20 rounded-lg object-cover" alt={file.name} />}
    <IconButton className="absolute -top-1.5 -right-1.5 size-6 rounded-full" variant="contrast"
      aria-label={`Удалить ${file.name}`} onClick={remove}><X /></IconButton>
  </div>;
}

type DemoProps = {
  background: 'white' | 'gray';
  initialText: string;
  loading: boolean;
  withAttachments: boolean;
  error?: string;
};

function Demo({ background, initialText, loading, withAttachments, error }: DemoProps) {
  const [value, setValue] = useState(initialText);
  const [files, setFiles] = useState<File[]>([]);
  const picker = useRef<HTMLInputElement>(null);
  return <div className="mx-auto w-full" style={{ maxWidth: withAttachments ? 562 : 292 }}>
    <input hidden ref={picker} type="file" multiple accept="image/*,video/*" onChange={event => {
      setFiles([...files, ...Array.from(event.target.files ?? [])]);
      event.target.value = '';
    }} />
    <MessageInput value={value} onChange={setValue}
      placeholder={withAttachments ? 'Оставьте комментарий' : 'Спросите об ответах опроса'}
      background={background} loading={loading} error={error}
      onAttach={withAttachments ? () => picker.current?.click() : undefined}
      attachments={withAttachments && files.length > 0 && files.map((file, i) => <Preview key={i} file={file}
        remove={() => setFiles(files.filter((_, n) => n !== i))} />)}
      onSend={() => { setFiles([]); setValue(''); }} />
  </div>;
}

const meta = {
  title: 'Form/MessageInput',
  id: 'form-messageinput',
  tags: ['autodocs'],
  component: Demo,
  args: { initialText: '', background: 'gray', loading: false, withAttachments: false },
  parameters: {
    sourceFiles: ['src/components/ui/message-input.tsx'],
    design: figmaDesignsFor('form-messageinput--default'),
    docs: { description: { component: 'При фокусе кнопки перемещаются под текст. Высота меняется за 200 мс. После 112 пикселей текст прокручивается внутри поля. Enter отправляет сообщение, Shift+Enter добавляет строку. В примере с вложениями файлы доступны только для предпросмотра.' } },
  },
} satisfies Meta<typeof Demo>;
export default meta;
export const Default: StoryObj<typeof meta> = { name: 'MessageInput' };
export const Filled: StoryObj<typeof meta> = { args: { initialText: 'Значение' } };
export const White: StoryObj<typeof meta> = { args: { background: 'white' } };
export const Multiline: StoryObj<typeof meta> = {
  name: 'Прокрутка длинного сообщения',
  args: { initialText: 'Сравни две группы респондентов.\nКакие вопросы они пропускали чаще всего?\nПриведи примеры из открытых ответов и выдели общие темы.' },
};
export const Sending: StoryObj<typeof meta> = { name: 'Отправка', args: { initialText: 'Покажи основные выводы', loading: true } };
export const Attachments: StoryObj<typeof meta> = { name: 'С вложениями', args: { withAttachments: true } };
export const ErrorMessage: StoryObj<typeof meta> = { name: 'Ошибка', args: { initialText: 'Покажи основные выводы', error: 'Не удалось отправить сообщение' } };
