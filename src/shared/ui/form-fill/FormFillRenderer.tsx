import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import { createForm, onFormValuesChange } from '@formily/core';

import type { FormStoreInstance } from '../../hooks/formStore.types';
import type { FormFieldInstance, FormPageInstance } from '../../types/form-builder.types';
import { isDivider } from '../../types/form-builder.types';
import { collectFieldIds } from '../../formily/collectFieldIds';
import { LazyFormilyFormRenderer } from '../../formily/lazyFormilyFormRenderer';
import { pageToFormilySchema } from '../../formily/schemaMapper';
import { shouldUseFormilyRuntime } from '../../formily/supportedTypes';
import { LegacyFormFill } from './LegacyFormFill';

export interface FormFillRendererHandle {
  validateFields: (names?: string[]) => Promise<Record<string, unknown>>;
  getFieldsValue: () => Record<string, unknown>;
  setFieldsValue: (values: Record<string, unknown>) => void;
  resetFields: () => void;
}

export interface FormFillRendererProps {
  pages: FormPageInstance[];
  pageIndex: number;
  shown?: Set<string>;
  legacyStore: FormStoreInstance;
  /** Called with all current values whenever an answer changes (drives answer-based jumps) */
  onValuesChange?: (values: Record<string, unknown>) => void;
}

function visibleFields(fields: FormFieldInstance[], shown: Set<string>): FormFieldInstance[] {
  const visible: FormFieldInstance[] = [];
  for (const field of fields) {
    if (field.type === 'group') {
      const children = visibleFields(field.children ?? [], shown);
      if (children.some(child => !isDivider(child))) visible.push({ ...field, children });
    } else if (shown.has(field.id)) {
      visible.push(field);
    }
  }
  return visible;
}

const buildPagesIdentity = (pages: FormPageInstance[]): string =>
  pages
    .map((page) => `${page.id}:${collectFieldIds(page.fields).join(',')}`)
    .join('|');

export const FormFillRenderer = forwardRef<FormFillRendererHandle, FormFillRendererProps>(
  function FormFillRenderer({ pages, pageIndex, shown, legacyStore, onValuesChange }, ref) {
    const useFormily = shouldUseFormilyRuntime(pages);
    const currentPage = useMemo(() => {
      const page = pages[pageIndex];
      return page && shown ? { ...page, fields: visibleFields(page.fields, shown) } : page;
    }, [pages, pageIndex, shown]);
    const currentFields = useMemo(
      () => currentPage?.fields ?? [],
      [currentPage],
    );

    const allFieldIds = useMemo(
      () => pages.flatMap((page) => collectFieldIds(page.fields)),
      [pages],
    );

    const pageSchema = useMemo(
      () => (currentPage ? pageToFormilySchema(currentPage) : { type: 'object', properties: {} }),
      [currentPage],
    );

    const formCache = useMemo(() => {
      const identity = buildPagesIdentity(pages);
      return { identity, form: createForm() };
    }, [pages]);

    const pagesIdentity = formCache.identity;
    const formilyForm = formCache.form;

    const onValuesChangeRef = useRef(onValuesChange);
    useEffect(() => {
      onValuesChangeRef.current = onValuesChange;
    }, [onValuesChange]);

    useEffect(() => {
      if (!useFormily) return undefined;
      const effectsId = 'fill-values-change';
      formilyForm.addEffects(effectsId, () => {
        onFormValuesChange((form) => {
          onValuesChangeRef.current?.({ ...(form.values as Record<string, unknown>) });
        });
      });
      return () => formilyForm.removeEffects(effectsId);
    }, [formilyForm, useFormily]);

    const legacyValues = legacyStore.values;
    useEffect(() => {
      if (!useFormily) onValuesChangeRef.current?.(legacyValues);
    }, [legacyValues, useFormily]);

    useImperativeHandle(
      ref,
      () => ({
        validateFields: async (names?: string[]) => {
          if (useFormily) {
            const targets = names ?? allFieldIds;
            await Promise.all(targets.map((name) => formilyForm.validate(name)));
            return formilyForm.values as Record<string, unknown>;
          }
          return legacyStore.validateFields(names);
        },
        getFieldsValue: () => {
          if (useFormily) {
            return formilyForm.values as Record<string, unknown>;
          }
          return legacyStore.getFieldsValue();
        },
        setFieldsValue: (values: Record<string, unknown>) => {
          if (useFormily) {
            formilyForm.setValues(values);
            return;
          }
          legacyStore.setFieldsValue(values);
        },
        resetFields: () => {
          if (useFormily) {
            formilyForm.reset();
            return;
          }
          legacyStore.resetFields();
        },
      }),
      [allFieldIds, formilyForm, legacyStore, useFormily],
    );

    if (!useFormily) {
      return <LegacyFormFill fields={currentFields} store={legacyStore} />;
    }

    // The parent suspends the navigation buttons together with the fields.
    return <LazyFormilyFormRenderer key={pagesIdentity} schema={pageSchema} form={formilyForm} />;
  },
);
