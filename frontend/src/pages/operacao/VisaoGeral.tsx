import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { marketplace, operacao } from '../../api'
import { formatarCentavos } from '../../formatos'
import type { FreightNaOperacao, OperationsOverview } from '../../types'
import TabelaDeFretes from './TabelaDeFretes'

const INTERVALO_MS = 15000

/** Visão geral da operação: os números de hoje e o que precisa de atenção agora. */
export default function VisaoGeral() {
  const [resumo, setResumo] = useState<OperationsOverview | null>(null)
  const [fretes, setFretes] = useState<FreightNaOperacao[] | null>(null)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    let cancelado = false
    const ler = () => {
      Promise.all([marketplace.operationsOverview(), operacao.fretes()])
        .then(([r, f]) => {
          if (cancelado) return
          setResumo(r)
          setFretes(f.slice(0, 8))
          setErro(false)
        })
        .catch(() => {
          if (!cancelado) setErro(true)
        })
    }
    ler()
    const t = setInterval(ler, INTERVALO_MS)
    return () => {
      cancelado = true
      clearInterval(t)
    }
  }, [])

  const f = resumo?.freights

  return (
    <>
      <header className="lv-painel-cabecalho">
        <h1>Visão geral</h1>
        <p>Atualiza sozinha a cada 15 segundos.</p>
      </header>
      {erro && (
        <p className="lv-painel-erro" role="alert">
          Não foi possível carregar os números agora.
        </p>
      )}
      <section className="lv-painel-kpis" aria-label="Números de hoje" aria-busy={!resumo}>
        <article className="lv-kpi">
          <span>Fretes hoje</span>
          <strong>{f ? f.today : '—'}</strong>
          <small>{f ? formatarCentavos(f.todayValueCents) : ' '}</small>
        </article>
        <article className={`lv-kpi${f && f.searching > 0 ? ' lv-kpi--atencao' : ''}`}>
          <span>Procurando motorista</span>
          <strong>{f ? f.searching : '—'}</strong>
          <small>{f ? `${f.awaitingPayment} aguardando Pix` : ' '}</small>
        </article>
        <article className={`lv-kpi${f && f.noDriver > 0 ? ' lv-kpi--alerta' : ''}`}>
          <span>Sem motorista hoje</span>
          <strong>{f ? f.noDriver : '—'}</strong>
          <small>{f ? `${f.cancelledToday} cancelado(s) pelo cliente` : ' '}</small>
        </article>
        <Link
          to="/operacao/motoristas"
          className={`lv-kpi${resumo && resumo.driversPending > 0 ? ' lv-kpi--atencao' : ''}`}
        >
          <span>Cadastros em análise</span>
          <strong>{resumo ? resumo.driversPending : '—'}</strong>
          <small>{resumo ? `${resumo.driversOnline} motorista(s) online` : ' '}</small>
        </Link>
      </section>
      <section className="lv-painel-cartao">
        <div className="lv-painel-cartao-topo">
          <h2>Últimos fretes</h2>
          <Link to="/operacao/fretes">Ver todos</Link>
        </div>
        <TabelaDeFretes fretes={fretes} />
      </section>
      <p className="lv-painel-nota">
        {resumo
          ? `${resumo.customers} cliente(s) · ${resumo.drivers} motorista(s) · ${resumo.operators} na operação`
          : ''}
      </p>
    </>
  )
}
