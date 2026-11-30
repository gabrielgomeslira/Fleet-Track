import { NavLink } from 'react-router-dom'
import { Truck, LayoutDashboard, Package, Radio, LogOut, IdCard } from 'lucide-react'
import Logo from './brand/Logo'

interface SidebarProps {
  onNavigate?: () => void
  /** Encerra a sessão; sem ele, o botão Sair não aparece. */
  onSair?: () => void
}

// Trilho de navegação com ícone sobre rótulo, como a navegação lateral da referência ORRERY (ADR-0021)
export default function Sidebar({ onNavigate, onSair }: SidebarProps = {}) {
  const links = [
    { to: '/operacao', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/operacao/veiculos', label: 'Veículos', icon: Truck },
    { to: '/operacao/entregas', label: 'Entregas', icon: Package },
    { to: '/operacao/telemetria', label: 'Telemetria', icon: Radio },
    { to: '/operacao/motoristas', label: 'Motoristas', icon: IdCard },
  ]

  return (
    <nav className="sidebar" aria-label="Navegação principal">
      <div className="logo">
        <Logo compact width={36} height={36} />
        <span className="logo-wordmark" aria-hidden="true">
          Levaí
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
      {onSair && (
        <button type="button" className="sidebar-sair" onClick={onSair}>
          <span className="nav-icon" aria-hidden="true">
            <LogOut size={18} strokeWidth={1.75} />
          </span>
          <span className="nav-label">Sair</span>
        </button>
      )}
    </nav>
  )
}
