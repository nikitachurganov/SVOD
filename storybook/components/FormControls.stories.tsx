import { useState } from 'react';
import { createForm } from '@formily/core';
import { FormilyFormRenderer } from '@/shared/formily/FormilyFormRenderer';
import { Button } from '@/components/ui/button';

import { FileInput } from '@/components/ui/fields/upload';
import { Form } from '@/components/ui/fields/form';
import { Input } from '@/components/ui/fields/text';
import { Radio } from '@/components/ui/fields/choices';

export default {
  tags: ['autodocs'],
  title: 'Form/Controls',
  id: 'form-controls',
  parameters: { sourceFiles: ['src/components/ui/input-group.tsx', 'src/components/ui/fields/form.tsx', 'src/components/ui/fields/text.tsx', 'src/components/ui/fields/select.tsx', 'src/components/ui/fields/calendar.tsx', 'src/components/ui/fields/upload.tsx', 'src/shared/formily/components/Fields.tsx', 'src/shared/formily/FormilyFormRenderer.tsx'] },
};

function SurveyExample() {
  const [form] = useState(() => createForm());
  const [result, setResult] = useState('');
  return <div style={{ maxWidth: 420 }}>
    <FormilyFormRenderer form={form} schema={{
      type: 'object',
      properties: {
        name: { type: 'string', title: 'Имя', required: true, 'x-decorator': 'FormItem', 'x-component': 'Input' },
        channel: { type: 'string', title: 'Канал', enum: [{ label: 'Почта', value: 'email' }, { label: 'Телефон', value: 'phone' }],
          'x-decorator': 'FormItem', 'x-component': 'Select' },
        date: { type: 'string', title: 'Дата', 'x-decorator': 'FormItem', 'x-component': 'DatePicker' },
        time: { type: 'string', title: 'Время', 'x-decorator': 'FormItem', 'x-component': 'TimePicker' },
      },
    }} />
    <Button onClick={() => form.submit(values => setResult(JSON.stringify(values))).catch(() => setResult(''))}>Проверить</Button>
    <output style={{ display: 'block', overflowWrap: 'anywhere' }}>{result}</output>
  </div>;
}

export const Survey = { render: SurveyExample };

function ContactExample() {
  const [result, setResult] = useState('');
  return <Form<{ contact: string; channel: string }> style={{ maxWidth: 420 }}
    onFinish={values => setResult(JSON.stringify(values))}>
    <Form.Item name="contact" label="Контакт" rules={[{ required: true, message: 'Укажите контакт' }]}>
      <Input />
    </Form.Item>
    <Form.Item name="channel" label="Способ связи" initialValue="email">
      <Radio.Group options={[{ label: 'Почта', value: 'email' }, { label: 'Телефон', value: 'phone' }]} />
    </Form.Item>
    <Button type="submit">Проверить</Button>
    <output>{result}</output>
  </Form>;
}

export const Contact = { render: ContactExample };

function AttachmentsExample() {
  const [files, setFiles] = useState<File[]>([]);
  return <FileInput files={files} onFiles={next => setFiles(current => [...current, ...next])}
    onRemove={index => setFiles(current => current.filter((_, i) => i !== index))}>
    Выберите файлы или перетащите их сюда
  </FileInput>;
}

export const Attachments = { render: AttachmentsExample };
