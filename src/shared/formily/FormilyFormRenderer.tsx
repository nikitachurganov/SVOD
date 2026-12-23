import { createForm, type Form as FormilyFormType } from '@formily/core';
import { FormProvider } from '@formily/react';
import { useState } from 'react';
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
  const [localForm] = useState(() => externalForm ?? createForm());
  const form = externalForm ?? localForm;

  return (
    <FormProvider form={form}>
      <form className="sv-form app-response-fields" noValidate onSubmit={event => event.preventDefault()}>
        <SchemaField schema={schema} />
      </form>
    </FormProvider>
  );
};

export default FormilyFormRenderer;
