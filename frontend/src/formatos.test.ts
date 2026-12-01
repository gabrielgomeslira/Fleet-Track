import { describe, it, expect } from 'vitest'
import { formatarCentavos } from './formatos'

describe('formatarCentavos', () => {
  it('formata centavos em reais no padrão brasileiro', () => {
    const limpo = (s: string) => s.replace(/\s/g, ' ')
    expect(limpo(formatarCentavos(1500))).toBe('R$ 15,00')
    expect(limpo(formatarCentavos(8900))).toBe('R$ 89,00')
    expect(limpo(formatarCentavos(123456))).toBe('R$ 1.234,56')
    expect(limpo(formatarCentavos(0))).toBe('R$ 0,00')
  })
})
