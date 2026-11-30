import { useEffect, useState } from 'react'
import { marketplace } from '../api'
import type { Catalog } from '../types'

let emCache: Catalog | null = null

/** Catálogo de veículos e itens, lido uma vez por visita e reaproveitado pelas etapas do pedido. */
export function useCatalogo() {
  const [catalogo, setCatalogo] = useState<Catalog | null>(emCache)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    if (emCache) return
    let cancelado = false
    marketplace
      .catalog()
      .then((c) => {
        emCache = c
        if (!cancelado) setCatalogo(c)
      })
      .catch(() => {
        if (!cancelado) setErro(true)
      })
    return () => {
      cancelado = true
    }
  }, [])

  return { catalogo, erro }
}

/** Só para os testes: esquece o catálogo guardado. */
export function esquecerCatalogo() {
  emCache = null
}
