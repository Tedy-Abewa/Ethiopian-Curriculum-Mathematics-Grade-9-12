import {useId, useState, type ReactElement} from 'react';
import styles from './styles.module.css';

export type BarChartItem = {
  label: string;
  value: number;
};

type Props = {
  title: string;
  unit: string;
  items: BarChartItem[];
  maximum?: number;
};

export default function AccessibleBarChart({
  title,
  unit,
  items,
  maximum,
}: Props): ReactElement {
  const generatedId = useId().replaceAll(':', '');
  const titleId = `${generatedId}-title`;
  const patternId = `${generatedId}-pattern`;
  const [tableVisible, setTableVisible] = useState(false);
  const maxValue = maximum ?? Math.max(1, ...items.map((item) => item.value));
  const chartHeight = Math.max(72, items.length * 38 + 12);

  return (
    <section className={styles.chart} aria-labelledby={titleId}>
      <header className={styles.header}>
        <h3 id={titleId}>{title}</h3>
        <button
          className="button button--secondary"
          type="button"
          aria-expanded={tableVisible}
          onClick={() => setTableVisible((visible) => !visible)}>
          {tableVisible ? 'View chart' : 'View as table'}
        </button>
      </header>
      {items.length === 0 ? (
        <p>No activity to chart yet.</p>
      ) : tableVisible ? (
        <div className={styles.tableWrap}>
          <table>
            <caption className={styles.srOnly}>{title} ({unit})</caption>
            <thead>
              <tr>
                <th scope="col">Label</th>
                <th scope="col">{unit}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.label}>
                  <th scope="row">{item.label}</th>
                  <td>{item.value}{unit === 'percent' ? '%' : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={styles.scroll}>
          <svg
            className={styles.svg}
            viewBox={`0 0 640 ${chartHeight}`}
            role="img"
            aria-labelledby={`${titleId}-svg-title`}>
            <title id={`${titleId}-svg-title`}>{title} measured in {unit}</title>
            <defs>
              <pattern
                id={patternId}
                width="8"
                height="8"
                patternUnits="userSpaceOnUse">
                <rect width="8" height="8" fill="var(--ifm-color-primary)" />
                <path d="M-2 2L2 -2M0 8L8 0M6 10L10 6" stroke="white" strokeWidth="2" />
              </pattern>
            </defs>
            {items.map((item, index) => {
              const y = index * 38 + 22;
              const barWidth = (item.value / maxValue) * 330;
              return (
                <g key={item.label}>
                  <text className={styles.label} x="0" y={y + 4}>
                    {item.label.length > 29
                      ? `${item.label.slice(0, 27)}…`
                      : item.label}
                  </text>
                  <rect
                    x="260"
                    y={y - 10}
                    width={Math.max(1, barWidth)}
                    height="18"
                    rx="4"
                    fill={`url(#${patternId})`}
                  />
                  <text className={styles.value} x={270 + barWidth} y={y + 4}>
                    {item.value}{unit === 'percent' ? '%' : ''}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
}
