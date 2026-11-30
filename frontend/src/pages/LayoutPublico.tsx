import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import Logo from '../components/brand/Logo'
import { AREA_DO_PAPEL, useAuth } from '../sessao'

/** Bandeiras e meios aceitos, em texto (sem logotipos de terceiros). */
const MEIOS_DE_PAGAMENTO = [
  'Visa',
  'Mastercard',
  'Elo',
  'American Express',
  'Hipercard',
  'Pix',
] as const

const LINKS = [
  { para: '/#como-funciona', rotulo: 'Como funciona' },
  { para: '/#veiculos', rotulo: 'Veículos' },
  { para: '/#duvidas', rotulo: 'Dúvidas' },
] as const

/**
 * Moldura do site público e das áreas de cliente e motorista: sempre no tema claro do Levaí,
 * independente do tema escolhido para o painel de operação.
 */
export default function LayoutPublico({
  children,
  ctaMovel = false,
}: {
  children: ReactNode
  /** Botão fixo "Pedir um frete" no rodapé da tela do celular (só na home). */
  ctaMovel?: boolean
}) {
  const { usuario, sair } = useAuth()
  const navegar = useNavigate()
  const local = useLocation()
  const [menuAberto, setMenuAberto] = useState(false)

  // Trocar de página fecha o menu do celular.
  useEffect(() => {
    setMenuAberto(false)
  }, [local.pathname, local.hash])

  async function aoSair() {
    // Primeiro sai da área protegida; senão o guarda de rota manda para o login.
    navegar('/')
    await sair()
  }

  const acoes = usuario ? (
    <>
      <Link to={AREA_DO_PAPEL[usuario.role]} className="lv-link" viewTransition>
        Minha área
      </Link>
      <button type="button" className="lv-botao lv-botao--contorno" onClick={aoSair}>
        Sair
      </button>
    </>
  ) : (
    <>
      <Link to="/entrar" className="lv-link" viewTransition>
        Entrar
      </Link>
      <Link to="/pedir/enderecos" className="lv-botao" viewTransition>
        Pedir frete
      </Link>
    </>
  )

  return (
    <div className="lv-publico">
      <header className="lv-topo">
        <div className="lv-topo-interno">
          <Link to="/" className="lv-marca" aria-label="Levaí, página inicial" viewTransition>
            <Logo width={132} height={28} aria-hidden="true" />
          </Link>
          <nav className="lv-topo-links" aria-label="Seções">
            {LINKS.map((l) => (
              <a key={l.para} href={l.para}>
                {l.rotulo}
              </a>
            ))}
            <NavLink
              to="/motoristas"
              className={({ isActive }) => `lv-aba-motorista${isActive ? ' ativo' : ''}`}
              viewTransition
            >
              Seja motorista
            </NavLink>
          </nav>
          <div className="lv-topo-acoes">{acoes}</div>
          <button
            type="button"
            className="lv-menu-botao"
            aria-expanded={menuAberto}
            aria-controls="lv-menu-movel"
            onClick={() => setMenuAberto((v) => !v)}
          >
            <span className="lv-menu-icone" aria-hidden="true" />
            <span className="lv-oculto">{menuAberto ? 'Fechar menu' : 'Abrir menu'}</span>
          </button>
        </div>
        <div
          id="lv-menu-movel"
          className={`lv-menu-movel${menuAberto ? ' aberto' : ''}`}
          hidden={!menuAberto}
        >
          <nav aria-label="Menu">
            {LINKS.map((l) => (
              <a key={l.para} href={l.para} onClick={() => setMenuAberto(false)}>
                {l.rotulo}
              </a>
            ))}
            <Link to="/motoristas" className="lv-aba-motorista" viewTransition>
              Seja motorista
            </Link>
          </nav>
          <div className="lv-menu-movel-acoes">{acoes}</div>
        </div>
      </header>
      <main className="lv-conteudo">{children}</main>
      <footer className="lv-rodape">
        <div className="lv-rodape-grade">
          <div className="lv-rodape-marca">
            <Logo width={110} height={24} aria-hidden="true" />
            <p>
              Frete sob demanda: o motorista livre mais próximo, com o veículo certo para a carga.
            </p>
            <p className="lv-rodape-cidade">Atendendo São Paulo - SP</p>
          </div>
          <nav aria-label="Para você">
            <h2>Para você</h2>
            <Link to="/pedir/enderecos">Pedir um frete</Link>
            <a href="/#como-funciona">Como funciona</a>
            <a href="/#veiculos">Veículos e preços</a>
            <Link to="/cadastro?papel=cliente&tipo=loja">Conta para lojas</Link>
          </nav>
          <nav aria-label="Para motoristas">
            <h2>Motoristas</h2>
            <Link to="/motoristas">Seja motorista</Link>
            <a href="/motoristas#requisitos">Requisitos</a>
            <Link to="/motoristas/cadastro">Continuar cadastro</Link>
            <Link to="/entrar">Entrar</Link>
          </nav>
          <nav aria-label="Ajuda">
            <h2>Ajuda</h2>
            <a href="/#duvidas">Dúvidas frequentes</a>
            <a href="/#duvidas">O que não pode ser levado</a>
            <a href="/#duvidas">Cancelamento</a>
          </nav>
        </div>
        <div className="lv-rodape-pagamento">
          <span>Formas de pagamento</span>
          <ul aria-label="Formas de pagamento aceitas">
            {MEIOS_DE_PAGAMENTO.map((m) => (
              <li
                key={m}
                className={m === 'Pix' ? 'lv-selo-pagamento lv-selo-pix' : 'lv-selo-pagamento'}
              >
                {m}
              </li>
            ))}
          </ul>
        </div>
        <p className="lv-rodape-nota">
          Projeto open source de estudo: pagamentos e SMS são simulados. Fotos do Unsplash, por
          Vitaly Gariev, Rifki Kurniawan, Polina Kuzovkova e Claudio Schwarz; ilustrações feitas no
          próprio código.
        </p>
      </footer>
      {ctaMovel && (
        <div className="lv-cta-movel">
          <Link to="/pedir/enderecos" className="lv-botao lv-botao--grande" viewTransition>
            Pedir um frete
          </Link>
        </div>
      )}
    </div>
  )
}
