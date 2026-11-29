import { NavLink } from 'react-router-dom'
import { Truck, LayoutDashboard, Package, Radio } from 'lucide-react'
import Logo from './brand/Logo'

interface SidebarProps {
  onNavigate?: () => void
}

// Trilho de navegação com ícone sobre rótulo, como a navegação lateral da referência ORRERY (ADR-0021)
export default function Sidebar({ onNavigate }: SidebarProps = {}) {
  const links = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/vehicles', label: 'Veículos', icon: Truck },
    { to: '/deliveries', label: 'Entregas', icon: Package },
    { to: '/telemetry', label: 'Telemetria', icon: Radio },
  ]

  return (
    <nav className="sidebar" aria-label="Navegação principal">
      <div className="logo">
        <Logo compact width={36} height={36} />
        <span className="logo-wordmark" aria-hidden="true">
          FleetTrack
        </span>
      </div>
      {links.map((l) => (
        <NavLink
          key={l.to}
          to={l.to}
          end={l.end}
          className={({ isActive }) => (isActive ? 'active' : '')}
          onClick={() => onNavigate?.()}
        >
          <span className="nav-icon" aria-hidden="true">
            <l.icon size={18} strokeWidth={1.75} />
          </span>
          <span className="nav-label">{l.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
