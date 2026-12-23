import type { QuestionOptionStat, QuestionStat, ResponsesDay } from '../../api/surveys.api';
import { figmaTheme } from '../../context/figma-theme';
import { useThemeMode } from '../../context/theme.context';

function Columns({ data, metric = 'Ответов' }: { data: { label: string; value: number }[]; metric?: string }) {
  const high = Math.max(0, ...data.map(item => item.value));
  const low = Math.min(0, ...data.map(item => item.value));
  const range = high - low || 1;
  const zero = high / range * 100;
  return <div className="sv-chart-scroll" role="group" aria-label={metric}>
    <div className="sv-columns" style={{ minWidth: data.length * 52 }}>
      {data.map(({ label, value }, i) => <div key={i} className="sv-column" title={label + ' · ' + metric + ' ' + value}>
        <div className="sv-column-track">
          <div className="sv-column-bar" style={{
            top: zero - Math.max(value, 0) / range * 100 + '%',
            height: Math.abs(value) / range * 100 + '%',
            backgroundColor: figmaTheme.chart[0],
          }}>
            <strong data-negative={value < 0}>{value}</strong>
          </div>
        </div>
        <span>{label}</span>
      </div>)}
    </div>
  </div>;
}

export const ScaleHistogram = ({ distribution }: { distribution: QuestionStat['distribution'] }) =>
  <Columns data={distribution.map(item => ({ label: String(item.value), value: item.count }))} />;

export const DailyResponsesChart = ({ days }: { days: ResponsesDay[] }) =>
  <Columns data={days.map(day => ({
    label: new Date(day.date + 'T00:00:00Z').toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', timeZone: 'UTC' }),
    value: day.count,
  }))} />;

export const GroupMeansChart = ({ groups }: { groups: Array<{ label: string; mean: number | null }> }) =>
  <Columns metric="Среднее" data={groups.flatMap(item => item.mean == null ? [] : [{ label: item.label, value: item.mean }])} />;

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(start => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const pluralizeAnswers = (n: number): string => {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'ответ';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'ответа';
  return 'ответов';
};

export const SegmentPieChart = ({ options }: { options: QuestionOptionStat[] }) => {
  const { themeMode } = useThemeMode();
  const { inkDark, inkLight } = figmaTheme[themeMode];
  const palette = figmaTheme.chart;
  const threshold = Math.sqrt((luminance(inkLight) + 0.05) * (luminance(inkDark) + 0.05));
  const data = options.filter(item => item.count > 0);
  const total = data.reduce((sum, item) => sum + item.count, 0);
  const offsets = [0];
  for (const item of data) offsets.push(offsets[offsets.length - 1] + item.count / total);
  return (
    <div>
      <div className="survey-donut">
        <svg aria-hidden="true" viewBox="0 0 240 240" width="100%" height="240">
          {data.map((item, index) => {
            const color = palette[index % palette.length];
            const fraction = item.count / total;
            const angle = (offsets[index] + fraction / 2) * Math.PI * 2;
            const length = data.length === 1 ? 100 : Math.max(0.06, fraction * 100 - 0.38);
            return <g key={index}>
              <title>{item.label} · {item.count}</title>
              <circle cx="120" cy="120" r="95" fill="none" stroke={color} strokeWidth="42"
                pathLength="100" strokeDasharray={length + ' 100'} transform={'rotate(' + (offsets[index] * 360 - 90) + ' 120 120)'} />
              {fraction > 0.05 && <text x={120 + 95 * Math.sin(angle)} y={120 - 95 * Math.cos(angle)}
                textAnchor="middle" dominantBaseline="central" fontWeight={600} fontSize={figmaTheme.chartFontSize}
                fill={luminance(color) + 0.05 > threshold ? inkDark : inkLight}>{item.count}</text>}
            </g>;
          })}
        </svg>
        <div className="survey-donut__center" aria-hidden="true">
          <strong>{total}</strong>
          <span>{pluralizeAnswers(total)}</span>
        </div>
      </div>
      <ul className="survey-chart-legend">
        {data.map((item, index) => (
          <li key={index} title={item.label}>
            <span
              className="survey-chart-legend__dot"
              style={{ background: palette[index % palette.length] }}
              aria-hidden="true"
            />
            <span className="survey-chart-legend__text">{item.label}</span>
            <span className="survey-chart-legend__count">{item.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
