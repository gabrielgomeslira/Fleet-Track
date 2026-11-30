import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Logo from '../components/brand/Logo'
import { AREA_DO_PAPEL, useAuth } from '../sessao'

/** Cabeçalho do site público e das áreas de cliente e motorista. */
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
        <Link to="/" className="lv-marca" aria-label="Levaí, página inicial">
          <Logo width={132} height={28} aria-hidden="true" />
        </Link>
        <nav className="lv-topo-acoes" aria-label="Conta">
          {usuario ? (
            <>
              <Link to={AREA_DO_PAPEL[usuario.role]} className="lv-link">
                Minha área
              </Link>
              <button type="button" className="lv-botao lv-botao--secundario" onClick={aoSair}>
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
        </nav>
      </header>
      <main className="lv-conteudo">{children}</main>
    </div>
  )
}
