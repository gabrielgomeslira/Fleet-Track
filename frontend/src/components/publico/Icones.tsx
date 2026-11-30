import { Car, MapPinned, Navigation, PackageOpen, ReceiptText, Truck } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

/**
 * Ícones do site público, todos do Lucide (licença ISC). Os veículos maiores usam o mesmo caminhão
 * em tamanhos crescentes: o nome e a capacidade ao lado dizem a diferença.
 */
const VEICULO: Record<string, { icone: LucideIcon; tamanho: number }> = {
  carro: { icone: Car, tamanho: 46 },
  utilitario: { icone: Truck, tamanho: 46 },
  van: { icone: Truck, tamanho: 56 },
  caminhao_3_4: { icone: Truck, tamanho: 66 },
}

export function IconeVeiculo({ tipo }: { tipo: string }) {
  const { icone: Icone, tamanho } = VEICULO[tipo] ?? VEICULO.utilitario
  return (
    <span className="lv-icone-veiculo" aria-hidden="true">
      <Icone size={tamanho} strokeWidth={1.6} />
    </span>
  )
}

const PASSO: LucideIcon[] = [MapPinned, PackageOpen, ReceiptText, Navigation]

export function IconePasso({ passo }: { passo: number }) {
  const Icone = PASSO[passo - 1] ?? MapPinned
  return (
    <span className="lv-icone-passo" aria-hidden="true">
      <Icone size={26} strokeWidth={1.8} />
    </span>
  )
}
