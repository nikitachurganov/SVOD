import { createForm, type Form as FormilyFormType } from '@formily/core';
import { FormProvider } from '@formily/react';
import { Form } from '@formily/antd-v5';
import type { ISchema } from '@formily/json-schema';

import { SchemaField } from './fieldRegistry';

interface FormilyFormRendererProps {
  schema: ISchema;
  form?: FormilyFormType;
}

export const FormilyFormRenderer = ({
  schema,
  form: externalForm,
}: FormilyFormRendererProps) => {
  const form = externalForm ?? createForm();

  return (
    <FormProvider form={form}>
      <Form component="form" layout="vertical" colon={false}>
        <SchemaField schema={schema} />
      </Form>
    </FormProvider>
  );
};

export default FormilyFormRenderer;
