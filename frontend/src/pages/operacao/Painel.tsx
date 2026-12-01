import { useEffect, useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import Sidebar from '../../components/Sidebar'
import { useAuth } from '../../sessao'

type Tema = 'claro' | 'escuro'
const CHAVE_DO_TEMA = 'levai.painel.tema'

function temaSalvo(): Tema {
  try {
    return localStorage.getItem(CHAVE_DO_TEMA) === 'escuro' ? 'escuro' : 'claro'
  } catch {
    return 'claro'
  }
}

/**
 * Moldura do painel de operação no design do Levaí: barra lateral e conteúdo em cartões. Claro por
 * padrão, com o escuro como opção de quem passa horas na operação (fica guardado no navegador).
 */
export default function Painel() {
  const { usuario, sair } = useAuth()
  const navegar = useNavigate()
  const [tema, setTema] = useState<Tema>(temaSalvo)

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE_DO_TEMA, tema)
    } catch {
      // sem armazenamento: o tema vale só nesta visita
    }
  }, [tema])

  return (
    <div className="lv-painel" data-tema={tema}>
      <Sidebar
        nome={usuario?.name}
        tema={tema}
        onAlternarTema={() => setTema((t) => (t === 'claro' ? 'escuro' : 'claro'))}
        onSair={async () => {
          // Primeiro sai da área protegida; senão o guarda de rota manda para o login.
          navegar('/')
          await sair()
        }}
      />
      <main className="lv-painel-conteudo">
        <Outlet />
      </main>
    </div>
  )
}
