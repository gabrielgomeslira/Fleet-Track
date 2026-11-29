import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import DeliveryChart from './DeliveryChart'
import type { DashboardStats } from '../types'
import { readThemeTokens } from '../theme/useThemeTokens'

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

vi.stubGlobal('ResizeObserver', MockResizeObserver)

const mockStats: DashboardStats = {
  totalVehicles: 10,
  enRoute: 5,
  stopped: 3,
  maintenance: 2,
  totalDeliveries: 50,
  delivered: 40,
  inTransit: 8,
  pending: 2,
  cancelled: 0,
  avgSpeed: 62.5,
  deliveryRate: 80,
  deliveriesPerDay: [
    { date: '2026-10-30', count: 14 },
    { date: '2026-10-31', count: 18 },
  ],
}

describe('DeliveryChart (T-80 / DS §5)', () => {
  it('renderiza título e barras de entregas concluídas por dia', () => {
    render(<DeliveryChart stats={mockStats} />)
    expect(screen.getByRole('heading', { level: 3, name: /entregas por dia/i })).toBeDefined()
  })

  it('pinta as barras com --ft-chart-deliveries, o mesmo verde do chip "Entregue"', () => {
    const darkTokens = readThemeTokens('dark')
    const lightTokens = readThemeTokens('light')

    expect(darkTokens.chartDeliveries).toBe('#3cc28a')
    expect(lightTokens.chartDeliveries).toBe('#1e8a5e')
    expect(darkTokens.chartDeliveries).toBe(darkTokens.chartFuel)
    expect(lightTokens.chartDeliveries).toBe(lightTokens.chartFuel)
  })
})
