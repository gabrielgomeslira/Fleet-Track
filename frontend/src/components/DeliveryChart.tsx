import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { formatarDia } from '../formatos'
import type { DashboardStats } from '../types'
import { useThemeTokens } from '../theme/useThemeTokens'
import ChartTooltip from './charts/ChartTooltip'
import { FONTE_SANS } from '../theme/fontes'

interface Props {
  stats: DashboardStats
}

export default function DeliveryChart({ stats }: Props) {
  const tokens = useThemeTokens()

  const data = stats.deliveriesPerDay.map((d) => ({
    date: formatarDia(d.date, { day: '2-digit', month: '2-digit' }),
    entregas: d.count,
  }))

  return (
    <div className="chart-card">
      <h3>Entregas por Dia (14 dias)</h3>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data}>
          <CartesianGrid vertical={false} stroke={tokens.chartGrid} />
          <XAxis
            dataKey="date"
            stroke={tokens.chartGrid}
            tickLine={false}
            tick={{
              fill: tokens.textSecondary,
              fontSize: 11,
              fontFamily: FONTE_SANS,
            }}
          />
          <YAxis
            stroke="transparent"
            tickLine={false}
            width={32}
            tick={{
              fill: tokens.textSecondary,
              fontSize: 11,
              fontFamily: FONTE_SANS,
            }}
            allowDecimals={false}
          />
          <Tooltip
            content={<ChartTooltip unit="entregas" />}
            cursor={{ fill: tokens.layer02, radius: 6 }}
          />
          <Bar
            dataKey="entregas"
            name="Entregas concluídas por dia"
            fill={tokens.chartDeliveries}
            radius={[6, 6, 0, 0]}
            maxBarSize={28}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
