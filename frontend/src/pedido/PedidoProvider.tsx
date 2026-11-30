import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  PedidoContext,
  apagarRascunho,
  gravarRascunho,
  lerRascunho,
  rascunhoVazio,
} from './rascunho'
import type { Rascunho } from './rascunho'

/** Guarda o rascunho do pedido para todas as telas de /pedir e para a calculadora da home. */
export function PedidoProvider({ children }: { children: ReactNode }) {
  const [rascunho, setRascunho] = useState<Rascunho>(lerRascunho)
  const [fotos, setFotos] = useState<File[]>([])

  const alterar = useCallback((mudanca: Partial<Rascunho>) => {
    setRascunho((atual) => {
      const novo = { ...atual, ...mudanca }
      gravarRascunho(novo)
      return novo
    })
  }, [])

  const limpar = useCallback(() => {
    apagarRascunho()
    setRascunho(rascunhoVazio())
    setFotos([])
  }, [])

  const valor = useMemo(
    () => ({ rascunho, fotos, alterar, setFotos, limpar }),
    [rascunho, fotos, alterar, limpar],
  )
  return <PedidoContext.Provider value={valor}>{children}</PedidoContext.Provider>
}
