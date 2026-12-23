import type { FormFieldInstance } from '../../types/form-builder.types';
import type { FormStoreInstance } from '../../hooks/formStore.types';
import { FormProvider } from '../../hooks/FormProvider';
import { PreviewFields } from '../form-builder/FormPreviewModal';

interface LegacyFormFillProps {
  fields: FormFieldInstance[];
  store: FormStoreInstance;
}

/** Legacy runtime: PreviewField + useFormStore */
export const LegacyFormFill = ({ fields, store }: LegacyFormFillProps) => (
  <FormProvider store={store}>
    <PreviewFields fields={fields} />
  </FormProvider>
);
