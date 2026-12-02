import { useState } from 'react';
import { Tag } from 'antd';
import { AppButton as Button } from '@/shared/ui/AppButton';
import {
  BookOutlined,
  DownOutlined,
  EditOutlined,
  ExclamationCircleOutlined,
  UpOutlined,
} from '../materialIcons';

import type { MethodologySummary } from '../../api/surveys.api';

export interface MethodologySummaryCardProps {
  summary: MethodologySummary;
  onOpenReport: () => void;
  onEditSet?: () => void;
  disabled?: boolean;
  /** "white" — on the survey page (a white block on the grey work area); "grey" — in the builder panel */
  surface?: 'grey' | 'white';
}

export const MethodologySummaryCard = ({
  summary,
  onOpenReport,
  onEditSet,
  disabled,
  surface = 'grey',
}: MethodologySummaryCardProps) => {
  const [showWarnings, setShowWarnings] = useState(false);
  const white = surface === 'white';

  return (
    <div
      style={{
        border: '1px solid var(--app-border)',
        borderRadius: 12,
        padding: white ? '20px 24px' : 12,
        background: white ? 'var(--app-surface)' : 'var(--app-bg)',
        // The card sits outside antd typography: without its own colour the text stays black in the dark theme
        color: 'var(--app-text)',
        display: 'flex',
        flexDirection: 'column',
        gap: white ? 14 : 8,
        fontSize: white ? 14 : 13,
        lineHeight: white ? 1.6 : 1.5,
      }}
    >
      <div style={{ fontWeight: 600 }}>Использованные методики</div>

      {summary.category_name && (
        <div style={{ color: 'var(--app-text-secondary)' }}>{summary.category_name}</div>
      )}

      {summary.goals.length > 0 && (
        <div>
          <span style={{ color: 'var(--app-text-secondary)' }}>Цель: </span>
          {summary.goals.join('; ')}
        </div>
      )}

      <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: white ? 10 : 0 }}>
        {summary.methodologies.map((item) => (
          <li key={item.id}>
            <span style={{ fontWeight: 500 }}>{item.name}</span>
            <span style={{ color: 'var(--app-text-secondary)' }}>
              {' — '}
              {item.summary}
              {item.questions_count > 0 ? ` (вопросов: ${item.questions_count})` : ''}
            </span>
          </li>
        ))}
      </ul>

      {summary.standards_note && (
        <div style={{ color: 'var(--app-text-secondary)', fontSize: white ? 13 : 12 }}>
          {summary.standards_note}
        </div>
      )}

      {summary.warnings.length > 0 && (
        <div>
          <Button
            type="link"
            size="small"
            style={{ padding: 0, height: 'auto', color: 'var(--app-text-warning, #d48806)' }}
            icon={<ExclamationCircleOutlined />}
            onClick={() => setShowWarnings((prev) => !prev)}
          >
            Замечания к формулировкам: {summary.warnings.length}{' '}
            {showWarnings ? <UpOutlined /> : <DownOutlined />}
          </Button>
          {showWarnings && (
            <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
              {summary.warnings.map((warning, index) => (
                <li key={`${warning.rule}-${index}`} style={{ marginBottom: 4 }}>
                  {warning.field && <Tag style={{ marginRight: 4 }}>{warning.field}</Tag>}
                  {warning.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Button size="small" icon={<BookOutlined />} onClick={onOpenReport} disabled={disabled}>
          Подробный обзор методик
        </Button>
        {onEditSet && (
          <Button size="small" icon={<EditOutlined />} onClick={onEditSet} disabled={disabled}>
            Изменить набор
          </Button>
        )}
      </div>
    </div>
  );
};
