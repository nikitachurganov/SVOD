import { FieldDescription } from '../form-fill/SurveyText';
import { useEffect, type CSSProperties } from 'react';
import { Radio, Rate, Slider } from '@/components/ui/fields/choices';
import { AppButton as Button } from '@/shared/ui/AppButton';
import type { FormFieldInstance } from '../../types/form-builder.types';
import { getRatingConfig } from '../../utils/fieldConfig';
import {
  getNpsCategory,
  isRatingFieldValue,
  type RatingFieldValue,
} from '../../types/field-values.types';
import { FieldLabel } from './FieldLabel';

interface RatingInputProps {
  field: FormFieldInstance;
  value: RatingFieldValue | number | undefined;
  onChange: (value: RatingFieldValue | undefined) => void;
  error?: string;
  /** Hide label/description when the host (e.g. Formily FormItem) already renders them */
  hideMeta?: boolean;
}

const toRatingValue = (
  value: RatingFieldValue | number | undefined,
  config: ReturnType<typeof getRatingConfig>,
): RatingFieldValue | undefined => {
  if (isRatingFieldValue(value)) return value;
  if (typeof value === 'number') {
    return {
      value,
      min: config.min,
      max: config.max,
    };
  }
  return undefined;
};

const buildRatingPayload = (
  raw: number,
  config: ReturnType<typeof getRatingConfig>,
): RatingFieldValue => {
  const payload: RatingFieldValue = {
    value: raw,
    min: config.min,
    max: config.max,
  };
  if (config.ratingVariant === 'nps') {
    payload.npsCategory = getNpsCategory(raw);
  }
  return payload;
};

export const RatingInput = ({ field, value, onChange, error, hideMeta }: RatingInputProps) => {
  const config = getRatingConfig(field);
  const current = toRatingValue(value, config);

  useEffect(() => {
    if (config.defaultValue !== undefined && current === undefined) {
      onChange(buildRatingPayload(config.defaultValue, config));
    }
    // defaultValue is applied once on mount when value is empty
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const numericOptions = Array.from(
    { length: Math.floor((config.max - config.min) / config.step) + 1 },
    (_, index) => config.min + index * config.step,
  );

  const handleChange = (next: number | null) => {
    if (next === null || Number.isNaN(next)) {
      if (config.allowClear) onChange(undefined);
      return;
    }
    onChange(buildRatingPayload(next, config));
  };

  const renderControl = () => {
    switch (config.ratingVariant) {
      case 'stars':
        return (
          <Rate
            value={current?.value}
            count={config.max}
            allowClear={config.allowClear}
            disabled={config.disabled}
            onChange={(next) => handleChange(next)}
          />
        );
      case 'slider': {
        const range = config.max - config.min;
        const offset = (current?.value ?? config.min) - config.min;
        const fraction = range > 0 ? Math.max(0, Math.min(1, offset / range)) : 0;
        return (
          <div className="app-rating-slider" style={{ '--app-rating-slider-fraction': fraction } as CSSProperties}>
            <Slider
              ariaLabelForHandle={field.label || undefined}
              min={config.min}
              max={config.max}
              step={config.step}
              value={current?.value}
              disabled={config.disabled}
              onChange={(next) => handleChange(next)}
            />
            {config.showValue ? (
              <div className="app-rating-slider__value">
                <span className="app-rating-slider__caption">Значение: </span>
                {current?.value ?? '—'}
              </div>
            ) : null}
          </div>
        );
      }
      case 'nps':
      case 'numeric_scale':
        return (
          <div>
            <div className="app-rating-scroll">
              <div className="app-rating-scale">
                <Radio.Group
                  aria-label={field.label || 'Оценка по шкале'}
                  orientation="horizontal"
                  value={current?.value}
                  disabled={config.disabled}
                  onChange={(event) => handleChange(Number(event.target.value))}
                >
                  {numericOptions.map(option => (
                    <Radio.Button key={option} value={option} className="app-rating-button">
                      {option}
                    </Radio.Button>
                  ))}
                </Radio.Group>
                {(config.leftLabel || config.rightLabel) && (
                  <div className="app-rating-labels">
                    <span>{config.leftLabel}</span>
                    <span>{config.rightLabel}</span>
                  </div>
                )}
              </div>
            </div>
            {config.showValue && current ? (
              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--app-text-secondary)', marginTop: 'var(--space-8px)' }}>
                Выбрано: {current.value}
                {current.npsCategory ? ` (${current.npsCategory})` : ''}
              </div>
            ) : null}
            {config.allowClear && current ? (
              <Button
                type="link"
                size="small"
                style={{ paddingLeft: 0, marginTop: 'var(--space-4px)' }}
                onClick={() => handleChange(null)}
              >
                Сбросить
              </Button>
            ) : null}
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div style={{ marginBottom: hideMeta ? 0 : 'var(--respondent-question-margin, var(--space-24px))' }}>
      {hideMeta ? null : (
        <FieldLabel
          question
          label={field.label || 'Оценка по шкале'}
          required={field.required}
          htmlFor={`field-${field.id}`}
        />
      )}
      {!hideMeta && <FieldDescription text={field.description} />}
      {renderControl()}
      {error ? (
        <div style={{ color: 'var(--app-text-error)', fontSize: '0.75rem', marginTop: 'var(--space-4px)' }}>
          {error}
        </div>
      ) : null}
    </div>
  );
};
