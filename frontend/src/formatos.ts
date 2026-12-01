const REAIS = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** Valor em centavos (como a API guarda dinheiro) formatado em reais: 1500 -> "R$ 15,00". */
export function formatarCentavos(centavos: number): string {
  return REAIS.format(centavos / 100)
}
