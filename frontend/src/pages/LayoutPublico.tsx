import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Logo from '../components/brand/Logo'
import { AREA_DO_PAPEL, useAuth } from '../sessao'

/**
 * Moldura do site público e das áreas de cliente e motorista: sempre no tema claro do Levaí,
 * independente do tema escolhido para o painel de operação.
 */
export default function LayoutPublico({ children }: { children: ReactNode }) {
  const { usuario, sair } = useAuth()
  const navegar = useNavigate()

  async function aoSair() {
    // Primeiro sai da área protegida; senão o guarda de rota manda para o login.
    navegar('/')
    await sair()
  }

  return (
    <div className="lv-publico">
      <header className="lv-topo">
        <div className="lv-topo-interno">
          <Link to="/" className="lv-marca" aria-label="Levaí, página inicial">
            <Logo width={132} height={28} aria-hidden="true" />
          </Link>
          <nav className="lv-topo-links" aria-label="Seções">
            <a href="/#como-funciona">Como funciona</a>
            <a href="/#veiculos">Veículos</a>
            <a href="/#motoristas">Para motoristas</a>
            <a href="/#duvidas">Dúvidas</a>
          </nav>
          <div className="lv-topo-acoes">
            {usuario ? (
              <>
                <Link to={AREA_DO_PAPEL[usuario.role]} className="lv-link">
                  Minha área
                </Link>
                <button type="button" className="lv-botao lv-botao--contorno" onClick={aoSair}>
                  Sair
                </button>
              </>
            ) : (
              <>
                <Link to="/entrar" className="lv-link">
                  Entrar
                </Link>
                <Link to="/cadastro" className="lv-botao">
                  Criar conta
                </Link>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="lv-conteudo">{children}</main>
      <footer className="lv-rodape">
        <div className="lv-rodape-interno">
          <div>
            <Logo width={110} height={24} aria-hidden="true" />
            <p>Frete sob demanda: o motorista mais próximo, com o veículo certo.</p>
          </div>
          <nav aria-label="Rodapé">
            <Link to="/cadastro?papel=cliente">Pedir um frete</Link>
            <Link to="/cadastro?papel=motorista">Seja motorista</Link>
            <Link to="/entrar">Entrar</Link>
          </nav>
          <p className="lv-rodape-nota">
            Projeto open source de estudo. Ilustrações feitas no próprio código.
          </p>
        </div>
      </footer>
    </div>
  )
}
