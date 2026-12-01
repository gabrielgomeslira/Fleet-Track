import { useEffect, useState } from 'react'
import { motoristas } from '../../api'
import FilaMotoristas from '../../components/FilaMotoristas'
import type { DriverInQueue } from '../../types'
import { CATEGORIA, SITUACAO_DO_MOTORISTA } from './rotulos'

function Todos() {
  const [lista, setLista] = useState<DriverInQueue[] | null>(null)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    motoristas
      .todos()
      .then(setLista)
      .catch(() => setErro(true))
  }, [])

  if (erro) {
    return (
      <p className="lv-painel-erro" role="alert">
        Não foi possível carregar os motoristas.
      </p>
    )
  }
  if (!lista) return <div className="lv-painel-esqueleto" aria-hidden="true" />
  if (lista.length === 0) return <p className="lv-painel-vazio">Nenhum motorista cadastrado.</p>

  return (
    <div className="lv-painel-tabela-rolagem">
      <table className="lv-painel-tabela">
        <thead>
          <tr>
            <th scope="col">Nome</th>
            <th scope="col">Situação</th>
            <th scope="col">Veículo</th>
            <th scope="col">Cidade</th>
            <th scope="col">Online</th>
          </tr>
        </thead>
        <tbody>
          {lista.map((m) => (
            <tr key={m.userId}>
              <td>
                {m.name}
                <small> · {m.email}</small>
              </td>
              <td>
                <span className={`lv-painel-tag lv-painel-tag--${m.onboarding.status}`}>
                  {SITUACAO_DO_MOTORISTA[m.onboarding.status] ?? m.onboarding.status}
                </span>
              </td>
              <td>
                {m.onboarding.vehicle
                  ? `${CATEGORIA[m.onboarding.vehicle.category] ?? m.onboarding.vehicle.category} · ${m.onboarding.vehicle.model} · ${m.onboarding.vehicle.plate}`
                  : '—'}
              </td>
              <td>{m.onboarding.personal.city ?? '—'}</td>
              <td>{m.online ? <span className="lv-painel-online">Online</span> : 'Offline'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Motoristas: a fila de cadastros em análise e a lista de todos. */
export default function Motoristas() {
  const [aba, setAba] = useState<'fila' | 'todos'>('fila')

  return (
    <>
      <header className="lv-painel-cabecalho">
        <h1>Motoristas</h1>
        <p>Confira os dados e as fotos antes de liberar os fretes.</p>
      </header>
      <div className="lv-painel-filtros" role="tablist" aria-label="Motoristas">
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'fila'}
          className={aba === 'fila' ? 'ativo' : ''}
          onClick={() => setAba('fila')}
        >
          Em análise
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'todos'}
          className={aba === 'todos' ? 'ativo' : ''}
          onClick={() => setAba('todos')}
        >
          Todos
        </button>
      </div>
      {aba === 'fila' ? (
        <FilaMotoristas />
      ) : (
        <section className="lv-painel-cartao">
          <Todos />
        </section>
      )}
    </>
  )
}
