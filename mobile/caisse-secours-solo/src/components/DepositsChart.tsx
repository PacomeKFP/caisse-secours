import type { PeriodPoint } from '../lib/storage-contract'
import { formatMoney } from '../lib/format'

interface DepositsChartProps {
  title: string
  total: number
  series: PeriodPoint[]
}

export default function DepositsChart({ title, total, series }: DepositsChartProps) {
  const max = Math.max(1, ...series.map(point => point.total))
  const step = Math.max(1, Math.ceil(series.length / 6))
  const peak = series.reduce(
    (best, point) => (point.total > best.total ? point : best),
    { total: 0, label: '' },
  )
  const average = series.length === 0 ? 0 : Math.round(total / series.length)
  return (
    <div className="card" style={{ cursor: 'default' }}>
      <div className="chart-head">
        <h3>{title}</h3>
        <strong>{formatMoney(total)}</strong>
      </div>
      <div className="chart" role="img" aria-label={`${title} : total ${formatMoney(total)}`}>
        {series.map((point, index) => (
          <div className="bar" key={`${point.label}-${index}`} title={`${point.label} : ${formatMoney(point.total)}`}>
            <div className="bar-track">
              <div className="bar-fill" style={{ height: `${Math.max(4, Math.round((point.total / max) * 100))}%` }} />
            </div>
            <span>{index % step === 0 || index === series.length - 1 ? point.label : ''}</span>
          </div>
        ))}
      </div>
      <p className="hint-text" style={{ marginBottom: 0 }}>
        Moyenne {formatMoney(average)} par barre{peak.label ? ` · Pic ${formatMoney(peak.total)} (${peak.label})` : ''}
      </p>
    </div>
  )
}
