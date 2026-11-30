import { useCallback, useEffect, useState } from 'react'
import { pedidos } from '../api'
import { usePedido } from './rascunho'

/** Segundos que faltam para a cotação vencer, atualizado a cada segundo, e como recalcular. */
export function useValidade() {
  const { rascunho, alterar } = usePedido()
  const expira = rascunho.quote ? new Date(rascunho.quote.expiresAt).getTime() : 0
  const calcular = useCallback(
    () => Math.max(0, Math.floor((expira - Date.now()) / 1000)),
    [expira],
  )
  const [restante, setRestante] = useState(calcular)

  useEffect(() => {
    setRestante(calcular())
    const t = setInterval(() => setRestante(calcular()), 1000)
    return () => clearInterval(t)
  }, [calcular])

  const recalcular = useCallback(async () => {
    const r = rascunho
    const cotacao = await pedidos.cotar({
      pickup: r.pickup,
      dropoff: r.dropoff,
      items: r.items,
      category: r.category,
      helper: r.helper,
      fragile: r.fragile,
      declaredValueCents: r.declaredValueCents,
    })
    alterar({
      quote: cotacao,
      category: cotacao.result.accepted ? cotacao.result.categorySlug : null,
      helper: cotacao.result.helper,
    })
    return cotacao
  }, [rascunho, alterar])

  const texto = `${Math.floor(restante / 60)}:${String(restante % 60).padStart(2, '0')}`
  return { restante, texto, vencida: restante <= 15, recalcular }
}
