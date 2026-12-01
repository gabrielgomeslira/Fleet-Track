import { useEffect, useState } from 'react'
import { operacao } from '../../api'
import type { FreightNaOperacao } from '../../types'
import TabelaDeFretes from './TabelaDeFretes'

const FILTROS = [
  { valor: '', rotulo: 'Todos' },
  { valor: 'aguardando_pagamento', rotulo: 'Aguardando Pix' },
  { valor: 'buscando_motorista', rotulo: 'Procurando motorista' },
  { valor: 'sem_motorista', rotulo: 'Sem motorista' },
  { valor: 'cancelado_cliente', rotulo: 'Cancelados' },
] as const

/** Fretes mais recentes, com filtro pela situação. */
export default function Fretes() {
  const [filtro, setFiltro] = useState('')
  const [fretes, setFretes] = useState<FreightNaOperacao[] | null>(null)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    let cancelado = false
    setFretes(null)
    operacao
      .fretes(filtro || undefined)
      .then((f) => {
        if (!cancelado) setFretes(f)
      })
      .catch(() => {
        if (!cancelado) setErro(true)
      })
    return () => {
      cancelado = true
    }
  }, [filtro])

  return (
    <>
      <header className="lv-painel-cabecalho">
        <h1>Fretes</h1>
        <p>Os 100 mais recentes.</p>
      </header>
      <div className="lv-painel-filtros" role="group" aria-label="Filtrar por situação">
        {FILTROS.map((f) => (
          <button
            key={f.valor}
            type="button"
            aria-pressed={filtro === f.valor}
            className={filtro === f.valor ? 'ativo' : ''}
            onClick={() => setFiltro(f.valor)}
          >
            {f.rotulo}
          </button>
        ))}
      </div>
      {erro && (
        <p className="lv-painel-erro" role="alert">
          Não foi possível carregar os fretes.
        </p>
      )}
      <section className="lv-painel-cartao">
        <TabelaDeFretes fretes={fretes} />
      </section>
    </>
  )
}
