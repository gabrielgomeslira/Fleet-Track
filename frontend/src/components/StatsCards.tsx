import { Truck, Navigation, Package, Gauge } from 'lucide-react'
import type { DashboardStats } from '../types'

interface Props {
  stats: DashboardStats
}

// Um só ponto de Signal por tela (ADR-0021): só o primeiro card leva a cor de destaque
export default function StatsCards({ stats }: Props) {
  const cards = [
    {
      label: 'Total Veículos',
      value: stats.totalVehicles,
      sub: `${stats.enRoute} em rota`,
      destaque: true,
      icon: Truck,
    },
    {
      label: 'Em Rota',
      value: stats.enRoute,
      sub: `${stats.stopped} parados`,
      destaque: false,
      icon: Navigation,
    },
    {
      label: 'Entregas',
      value: stats.totalDeliveries,
      sub: `${stats.deliveryRate}% concluídas`,
      destaque: false,
      icon: Package,
    },
    {
      label: 'Vel. Média',
      value: stats.avgSpeed != null ? `${stats.avgSpeed}` : 'sem dado',
      sub: 'km/h (em rota)',
      destaque: false,
      icon: Gauge,
    },
  ]

  return (
    <div className="stats-grid">
      {cards.map((c) => (
        <div key={c.label} className={`stat-card${c.destaque ? ' stat-card--destaque' : ''}`}>
          <div className="icon-wrapper" aria-hidden="true">
            <c.icon size={20} strokeWidth={1.75} />
          </div>
          <span className="label">{c.label}</span>
          <span className="value">{c.value}</span>
          <span className="sub">{c.sub}</span>
        </div>
      ))}
    </div>
  )
}
