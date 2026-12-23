import { AppCard } from '@/shared/ui/AppCard';
import { Statistic } from '@/components/ui/display';

import type { MetricResult } from '../../api/surveys.api';
import { formatNumber } from './surveyFormat';

export const MetricCard = ({ metric }: { metric: MetricResult }) => (
  <AppCard size="small" style={{ minWidth: 240, flex: '1 1 240px' }}>
    <Statistic
      title={metric.name}
      value={formatNumber(metric.value)}
      suffix={<span style={{ fontSize: 'var(--text-xs)' }}>{metric.unit}</span>}
    />
    <div style={{ marginTop: 'var(--space-4px)', fontSize: 'var(--text-xs)', color: 'var(--app-text-secondary)' }}>
      Ответов в расчёте: {metric.n}
    </div>
    {Object.keys(metric.details).length > 0 && (
      <div style={{ marginTop: 'var(--space-8px)', display: 'flex', flexDirection: 'column', gap: 2, fontSize: 13 }}>
        {Object.entries(metric.details).map(([label, value]) => (
          <div key={label} style={{ display: 'flex', justifyContent: 'space-between', gap: 'var(--space-8px)' }}>
            <span>{label}</span>
            <strong>{formatNumber(value)}</strong>
          </div>
        ))}
      </div>
    )}
    {metric.interpretation && (
      <div style={{ marginTop: 'var(--space-8px)', fontSize: 'var(--text-xs)', color: 'var(--app-text-secondary)' }}>
        {metric.interpretation}
      </div>
    )}
  </AppCard>
);
