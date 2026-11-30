import { createContext, useContext } from 'react'
import type { Address, CargoLine, QuoteResponse } from '../types'

/**
 * Rascunho do pedido de frete: tudo o que o cliente preenche antes de entrar na conta. Fica no
 * navegador (localStorage) para sobreviver ao login e a um recarregar de página; as fotos do item
 * "outro" ficam só na memória, porque arquivo não cabe ali.
 */
export interface Rascunho {
  pickup: Address
  dropoff: Address
  items: CargoLine[]
  category: string | null
  helper: boolean
  fragile: boolean
  declaredValueCents: number
  quote: QuoteResponse | null
  /** Texto digitado na calculadora da home, usado para começar o formulário de endereços. */
  busca: { pickup: string; dropoff: string }
}

export interface PedidoContextValue {
  rascunho: Rascunho
  fotos: File[]
  alterar: (mudanca: Partial<Rascunho>) => void
  setFotos: (fotos: File[]) => void
  limpar: () => void
}

export const PedidoContext = createContext<PedidoContextValue | null>(null)

export function usePedido(): PedidoContextValue {
  const contexto = useContext(PedidoContext)
  if (!contexto) throw new Error('usePedido precisa estar dentro de <PedidoProvider>.')
  return contexto
}

export const CHAVE_DO_RASCUNHO = 'levai.pedido.v1'

export function enderecoVazio(): Address {
  return {
    cep: '',
    street: '',
    number: '',
    complement: '',
    district: '',
    city: '',
    state: '',
    latitude: null,
    longitude: null,
    placeType: 'casa',
    floor: 0,
    hasElevator: false,
    pinConfirmed: false,
  }
}

export function rascunhoVazio(): Rascunho {
  return {
    pickup: enderecoVazio(),
    dropoff: enderecoVazio(),
    items: [],
    category: null,
    helper: false,
    fragile: false,
    declaredValueCents: 0,
    quote: null,
    busca: { pickup: '', dropoff: '' },
  }
}

export function lerRascunho(): Rascunho {
  try {
    const bruto = localStorage.getItem(CHAVE_DO_RASCUNHO)
    if (!bruto) return rascunhoVazio()
    const salvo = JSON.parse(bruto) as Partial<Rascunho>
    const base = rascunhoVazio()
    return {
      ...base,
      ...salvo,
      pickup: { ...base.pickup, ...salvo.pickup },
      dropoff: { ...base.dropoff, ...salvo.dropoff },
      busca: { ...base.busca, ...salvo.busca },
    }
  } catch {
    return rascunhoVazio()
  }
}

export function gravarRascunho(r: Rascunho): void {
  try {
    localStorage.setItem(CHAVE_DO_RASCUNHO, JSON.stringify(r))
  } catch {
    // Sem armazenamento (aba anônima, bloqueio): o pedido segue só na memória.
  }
}

export function apagarRascunho(): void {
  try {
    localStorage.removeItem(CHAVE_DO_RASCUNHO)
  } catch {
    // nada a fazer
  }
}

/** Endereço completo o bastante para cotar: rua, número, cidade e o pino conferido no mapa. */
export function enderecoPronto(a: Address): boolean {
  return (
    a.street.trim() !== '' &&
    a.number.trim() !== '' &&
    a.city.trim() !== '' &&
    a.state.trim().length === 2 &&
    a.latitude !== null &&
    a.longitude !== null &&
    a.pinConfirmed
  )
}

export function cargaPronta(r: Rascunho, fotos: File[]): boolean {
  if (r.items.length === 0) return false
  const outro = r.items.find((i) => i.slug === 'outro')
  if (!outro) return true
  return (
    !!outro.description?.trim() &&
    !!outro.lengthCm &&
    !!outro.widthCm &&
    !!outro.heightCm &&
    !!outro.weightKg &&
    fotos.length > 0
  )
}

export function cotacaoValida(r: Rascunho, agora = Date.now()): boolean {
  return (
    !!r.quote && r.quote.result.accepted && new Date(r.quote.expiresAt).getTime() > agora + 15_000
  )
}

export const ETAPAS = [
  { caminho: '/pedir/enderecos', rotulo: 'Endereços' },
  { caminho: '/pedir/carga', rotulo: 'Carga' },
  { caminho: '/pedir/veiculo', rotulo: 'Veículo' },
  { caminho: '/pedir/resumo', rotulo: 'Resumo' },
  { caminho: '/pedir/conta', rotulo: 'Conta' },
  { caminho: '/pedir/pagamento', rotulo: 'Pagamento' },
] as const

/**
 * Índice da última etapa que o rascunho já permite abrir. Endereços e carga liberam o veículo; uma
 * cotação aceita libera o resumo e o resto (conta e pagamento ainda conferem a sessão).
 */
export function ultimaEtapaLiberada(r: Rascunho, fotos: File[]): number {
  if (!enderecoPronto(r.pickup) || !enderecoPronto(r.dropoff)) return 0
  if (!cargaPronta(r, fotos)) return 1
  if (!r.quote?.result.accepted || !r.category) return 2
  return 5
}
