import { useCallback, useEffect, useState } from 'react'
import { ApiError, motoristas } from '../api'
import type { DriverInQueue } from '../types'

const DOCUMENTO: Record<string, string> = {
  cnh_frente: 'CNH (frente)',
  cnh_verso: 'CNH (verso)',
  crlv: 'CRLV',
  veiculo: 'Veículo',
}

function Cartao({ m, aoDecidir }: { m: DriverInQueue; aoDecidir: () => void }) {
  const [nota, setNota] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const c = m.onboarding

  async function decidir(decisao: 'aprovar' | 'corrigir' | 'recusar') {
    setErro(null)
    if (decisao !== 'aprovar' && !nota.trim()) {
      setErro('Escreva o motivo: o motorista vê esse texto.')
      return
    }
    setEnviando(true)
    try {
      await motoristas.analisar(m.userId, decisao, nota.trim() || undefined)
      aoDecidir()
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível registrar a decisão.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <article className="fila-cartao">
      <header>
        <div>
          <h2>{m.name}</h2>
          <span>{m.email}</span>
        </div>
        <small>
          Enviado em {c.submittedAt ? new Date(c.submittedAt).toLocaleString('pt-BR') : '—'}
        </small>
      </header>
      <dl className="fila-dados">
        <div>
          <dt>CPF</dt>
          <dd>{c.personal.cpf}</dd>
        </div>
        <div>
          <dt>Nascimento</dt>
          <dd>
            {c.personal.birthDate
              ? new Date(`${c.personal.birthDate}T12:00:00`).toLocaleDateString('pt-BR')
              : '—'}
          </dd>
        </div>
        <div>
          <dt>Cidade</dt>
          <dd>{c.personal.city}</dd>
        </div>
        <div>
          <dt>CNH</dt>
          <dd>
            {c.license.category} · {c.license.hasEar ? 'com EAR' : 'sem EAR'} · vence{' '}
            {c.license.expiresOn
              ? new Date(`${c.license.expiresOn}T12:00:00`).toLocaleDateString('pt-BR')
              : '—'}
          </dd>
        </div>
        <div>
          <dt>Veículo</dt>
          <dd>
            {c.vehicle
              ? `${c.vehicle.category} · ${c.vehicle.model} · ${c.vehicle.plate} · ${c.vehicle.year}`
              : '—'}
          </dd>
        </div>
        <div>
          <dt>Pix</dt>
          <dd>{c.payout.hasPixKey ? 'CPF do titular' : '—'}</dd>
        </div>
      </dl>
      <ul className="fila-docs">
        {c.documents.map((d) => (
          <li key={d.id}>
            <a href={motoristas.urlDocumento(m.userId, d.id)} target="_blank" rel="noreferrer">
              <img
                src={motoristas.urlDocumento(m.userId, d.id)}
                alt={DOCUMENTO[d.kind] ?? d.kind}
                loading="lazy"
              />
              <span>{DOCUMENTO[d.kind] ?? d.kind}</span>
            </a>
          </li>
        ))}
      </ul>
      <label className="fila-nota">
        <span>Motivo (obrigatório para corrigir ou recusar)</span>
        <textarea value={nota} maxLength={500} rows={2} onChange={(e) => setNota(e.target.value)} />
      </label>
      {erro && (
        <p className="fila-erro" role="alert">
          {erro}
        </p>
      )}
      <div className="fila-acoes">
        <button
          type="button"
          className="fila-botao fila-botao--aprovar"
          disabled={enviando}
          onClick={() => decidir('aprovar')}
        >
          Aprovar
        </button>
        <button
          type="button"
          className="fila-botao"
          disabled={enviando}
          onClick={() => decidir('corrigir')}
        >
          Pedir correção
        </button>
        <button
          type="button"
          className="fila-botao fila-botao--recusar"
          disabled={enviando}
          onClick={() => decidir('recusar')}
        >
          Recusar
        </button>
      </div>
    </article>
  )
}

/** Fila de cadastros de motorista em análise, com os documentos e a decisão da operação. */
export default function FilaMotoristas() {
  const [fila, setFila] = useState<DriverInQueue[] | null>(null)
  const [erro, setErro] = useState(false)

  const carregar = useCallback(() => {
    motoristas
      .fila()
      .then((f) => {
        setFila(f)
        setErro(false)
      })
      .catch(() => setErro(true))
  }, [])

  useEffect(() => {
    carregar()
  }, [carregar])

  return (
    <>
      <h1>Cadastros de motorista</h1>
      <p className="subtitle">Confira os dados e as fotos antes de liberar os fretes.</p>
      {erro && <p className="fila-erro">Não foi possível carregar a fila.</p>}
      {!fila && !erro && <p className="subtitle">Carregando...</p>}
      {fila?.length === 0 && <p className="fila-vazia">Nenhum cadastro esperando análise.</p>}
      <div className="fila">
        {fila?.map((m) => (
          <Cartao key={m.userId} m={m} aoDecidir={carregar} />
        ))}
      </div>
    </>
  )
}
