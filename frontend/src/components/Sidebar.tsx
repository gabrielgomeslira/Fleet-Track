import { NavLink } from 'react-router-dom'
import { LayoutDashboard, Package, IdCard, Users, LogOut, Moon, Sun } from 'lucide-react'
import Logo from './brand/Logo'

interface SidebarProps {
  onNavigate?: () => void
  /** Encerra a sessão; sem ele, o botão Sair não aparece. */
  onSair?: () => void
  nome?: string
  tema?: 'claro' | 'escuro'
  onAlternarTema?: () => void
}

const LINKS = [
  { to: '/operacao', label: 'Visão geral', icon: LayoutDashboard, end: true },
  { to: '/operacao/fretes', label: 'Fretes', icon: Package },
  { to: '/operacao/motoristas', label: 'Motoristas', icon: IdCard },
  { to: '/operacao/clientes', label: 'Clientes', icon: Users },
]

/** Barra lateral do painel de operação, no mesmo estilo do topo do site (item ativo em pílula). */
export default function Sidebar({
  onNavigate,
  onSair,
  nome,
  tema,
  onAlternarTema,
}: SidebarProps = {}) {
  return (
    <nav className="lv-painel-lateral" aria-label="Navegação principal">
      <div className="lv-painel-marca">
        <Logo width={118} height={26} aria-label="Levaí" />
        <span>Operação</span>
      </div>
      <div className="lv-painel-links">
        {LINKS.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.end}
            className={({ isActive }) => (isActive ? 'active' : '')}
            onClick={() => onNavigate?.()}
          >
            <l.icon size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>{l.label}</span>
          </NavLink>
        ))}
      </div>
      <div className="lv-painel-rodape">
        {onAlternarTema && (
          <button type="button" onClick={onAlternarTema}>
            {tema === 'escuro' ? (
              <Sun size={18} strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <Moon size={18} strokeWidth={1.8} aria-hidden="true" />
            )}
            <span>{tema === 'escuro' ? 'Tema claro' : 'Tema escuro'}</span>
          </button>
        )}
        {nome && <p className="lv-painel-pessoa">{nome}</p>}
        {onSair && (
          <button type="button" onClick={onSair}>
            <LogOut size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>Sair</span>
          </button>
        )}
      </div>
    </nav>
  )
}
