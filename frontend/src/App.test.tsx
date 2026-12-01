import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import App, { AppContent } from './App'
import { api, auth, marketplace } from './api'
import type { DashboardStats, Vehicle, Delivery } from './types'

// Mock de ResizeObserver para o Recharts rodar no ambiente jsdom
class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

vi.stubGlobal('ResizeObserver', MockResizeObserver)

// Mock de FleetMap para isolar do mapa MapLibre (WebGL) no jsdom
vi.mock('./components/FleetMap', () => ({
  default: () => <div data-testid="fleet-map">FleetMap Mock</div>,
}))

vi.mock('./api', () => ({
  configuracao: vi.fn().mockResolvedValue({ ambiente: 'prod', contas: [], senha: null }),
  api: {
    getVehicles: vi.fn(),
    getDeliveries: vi.fn(),
    getStats: vi.fn(),
    getTelemetry: vi.fn(),
  },
  auth: {
    me: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  },
  marketplace: {
    catalog: vi.fn(),
    operationsOverview: vi.fn(),
    driverOverview: vi
      .fn()
      .mockResolvedValue({ name: 'Rui', status: 'aprovado', online: false, vehicles: [] }),
  },
  pedidos: {
    meus: vi.fn().mockResolvedValue([]),
  },
  motoristas: {
    fila: vi.fn().mockResolvedValue([]),
  },
}))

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
  deliveriesPerDay: [{ date: '2026-10-31', count: 12 }],
}

const mockVehicles: Vehicle[] = [
  {
    id: 'v-1',
    plate: 'ABC-1234',
    model: 'Volvo FH',
    driverName: 'João Silva',
    status: 'em_rota',
    latitude: -23.55,
    longitude: -46.63,
    speed: 70,
    fuelLevel: 85,
    updatedAt: '2026-10-31T12:00:00Z',
  },
]

const mockDeliveries: Delivery[] = [
  {
    id: 'd-1',
    vehicleId: 'v-1',
    vehiclePlate: 'ABC-1234',
    origin: 'São Paulo',
    destination: 'Campinas',
    status: 'em_transito',
    createdAt: '2026-10-31T10:00:00Z',
    deliveredAt: null,
  },
]

/** O painel de operação montado no prefixo dele, como no App. */
function painelEm(caminho: string) {
  return (
    <MemoryRouter initialEntries={[caminho]}>
      <Routes>
        <Route
          path="/operacao/*"
          element={
            <AppContent vehicles={mockVehicles} deliveries={mockDeliveries} stats={mockStats} />
          }
        />
      </Routes>
    </MemoryRouter>
  )
}

describe('Rotas da Aplicação (T-18)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.getVehicles).mockResolvedValue(mockVehicles)
    vi.mocked(api.getDeliveries).mockResolvedValue(mockDeliveries)
    vi.mocked(api.getStats).mockResolvedValue(mockStats)
    vi.mocked(auth.me).mockResolvedValue({
      id: 'u-1',
      name: 'Operação',
      email: 'operacao@demo.levai',
      role: 'operacao',
      roles: ['operacao'],
      phone: null,
      phoneVerified: false,
      customerKind: null,
    })
    vi.mocked(marketplace.operationsOverview).mockResolvedValue({
      customers: 3,
      drivers: 2,
      driversPending: 1,
      operators: 1,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('AppContent com MemoryRouter', () => {
    it('renderiza a tela de Dashboard na rota "/operacao"', () => {
      render(painelEm('/operacao'))

      expect(screen.getByRole('heading', { level: 1, name: /dashboard de frota/i })).toBeDefined()
      expect(screen.getByText(/monitoramento em tempo real da frota logística/i)).toBeDefined()
    })

    it('renderiza a tela de Veículos na rota "/operacao/veiculos"', () => {
      render(painelEm('/operacao/veiculos'))

      expect(screen.getByRole('heading', { level: 1, name: /veículos/i })).toBeDefined()
      expect(screen.getByText('ABC-1234')).toBeDefined()
    })

    it('renderiza a tela de Entregas na rota "/operacao/entregas"', async () => {
      render(painelEm('/operacao/entregas'))

      expect(screen.getByRole('heading', { level: 1, name: /entregas/i })).toBeDefined()
      await waitFor(() => {
        expect(screen.getByText('São Paulo')).toBeDefined()
      })
    })

    it('renderiza a tela de Telemetria na rota "/operacao/telemetria"', () => {
      render(painelEm('/operacao/telemetria'))

      expect(screen.getByRole('heading', { level: 1, name: /telemetria/i })).toBeDefined()
    })

    it('redireciona rota desconhecida do painel para "/operacao"', () => {
      render(painelEm('/operacao/caminho-inexistente'))

      expect(screen.getByRole('heading', { level: 1, name: /dashboard de frota/i })).toBeDefined()
    })
  })

  describe('Navegação e histórico no navegador (App com BrowserRouter)', () => {
    it('navega pelas rotas ao clicar na Sidebar e suporta botão voltar do navegador', async () => {
      window.history.pushState({}, '', '/operacao')
      const user = userEvent.setup()

      render(<App />)

      // Aguarda carregamento inicial dos dados
      await waitFor(() => {
        expect(screen.getByRole('heading', { level: 1, name: /dashboard de frota/i })).toBeDefined()
      })
      expect(window.location.pathname).toBe('/operacao')

      // Clica em "Veículos"
      const vehiclesLink = screen.getByRole('link', { name: /veículos/i })
      await user.click(vehiclesLink)

      expect(window.location.pathname).toBe('/operacao/veiculos')
      expect(screen.getByRole('heading', { level: 1, name: /veículos/i })).toBeDefined()
      expect(vehiclesLink.getAttribute('aria-current')).toBe('page')

      // Clica em "Entregas"
      const deliveriesLink = screen.getByRole('link', { name: /entregas/i })
      await user.click(deliveriesLink)

      expect(window.location.pathname).toBe('/operacao/entregas')
      expect(screen.getByRole('heading', { level: 1, name: /entregas/i })).toBeDefined()
      expect(deliveriesLink.getAttribute('aria-current')).toBe('page')

      // Simula o botão voltar do navegador (history.back / popstate)
      act(() => {
        window.history.back()
        window.dispatchEvent(new PopStateEvent('popstate'))
      })

      await waitFor(() => {
        expect(window.location.pathname).toBe('/operacao/veiculos')
        expect(screen.getByRole('heading', { level: 1, name: /veículos/i })).toBeDefined()
      })
    })

    it('abre diretamente na rota configurada na URL (recarga)', async () => {
      window.history.pushState({}, '', '/operacao/veiculos')

      render(<App />)

      await waitFor(() => {
        expect(screen.getByRole('heading', { level: 1, name: /veículos/i })).toBeDefined()
      })
      expect(window.location.pathname).toBe('/operacao/veiculos')
    })
  })

  describe('Atualização periódica e ausência de simulação no front (T-37 / H-10)', () => {
    beforeEach(() => {
      vi.useFakeTimers()
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('recarrega dados com GET a cada 5s sem disparar simulação e limpa o intervalo ao desmontar (R12)', async () => {
      window.history.pushState({}, '', '/operacao')
      const { unmount } = render(<App />)

      // Carga inicial: primeiro a sessão (auth.me), depois os dados do painel
      for (let i = 0; i < 5; i++) {
        await act(async () => {
          await Promise.resolve()
        })
      }

      expect(api.getVehicles).toHaveBeenCalledTimes(1)
      expect(api.getDeliveries).toHaveBeenCalledTimes(1)
      expect(api.getStats).toHaveBeenCalledTimes(1)
      expect((api as unknown as { simulate?: unknown }).simulate).toBeUndefined()

      // Avança 5 segundos
      await act(async () => {
        vi.advanceTimersByTime(5000)
      })

      expect(api.getVehicles).toHaveBeenCalledTimes(2)
      expect(api.getDeliveries).toHaveBeenCalledTimes(2)
      expect(api.getStats).toHaveBeenCalledTimes(2)

      // Avança mais 5 segundos
      await act(async () => {
        vi.advanceTimersByTime(5000)
      })

      expect(api.getVehicles).toHaveBeenCalledTimes(3)
      expect(api.getDeliveries).toHaveBeenCalledTimes(3)
      expect(api.getStats).toHaveBeenCalledTimes(3)

      // Desmonta componente
      unmount()

      // Avança mais 10 segundos após desmontagem
      await act(async () => {
        vi.advanceTimersByTime(10000)
      })

      // Não deve ter chamado novas leituras após o unmount
      expect(api.getVehicles).toHaveBeenCalledTimes(3)
    })
  })
})

describe('Sessão e papéis (ADR-0022)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.getVehicles).mockResolvedValue(mockVehicles)
    vi.mocked(api.getDeliveries).mockResolvedValue(mockDeliveries)
    vi.mocked(api.getStats).mockResolvedValue(mockStats)
    vi.mocked(marketplace.catalog).mockResolvedValue({
      categories: [],
      items: [],
      pricing: {} as never,
    })
  })

  it('sem sessão, o painel de operação manda para o login guardando o caminho de volta', async () => {
    vi.mocked(auth.me).mockResolvedValue(null)
    window.history.pushState({}, '', '/operacao/veiculos')

    render(<App />)

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /entrar/i })).toBeDefined()
    })
    expect(window.location.pathname).toBe('/entrar')
    expect(new URLSearchParams(window.location.search).get('voltar')).toBe('/operacao/veiculos')
  })

  it('cliente que tenta abrir o painel de operação vai para a própria área', async () => {
    vi.mocked(auth.me).mockResolvedValue({
      id: 'c-1',
      name: 'Ana',
      email: 'ana@x.com',
      role: 'cliente',
      roles: ['cliente'],
      phone: null,
      phoneVerified: false,
      customerKind: null,
    })
    window.history.pushState({}, '', '/operacao')

    render(<App />)

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /olá, ana/i })).toBeDefined()
    })
    expect(window.location.pathname).toBe('/cliente')
    expect(api.getVehicles).not.toHaveBeenCalled()
  })

  it('login de motorista leva para a área do motorista, nunca para um voltar de outro papel', async () => {
    vi.mocked(auth.me).mockResolvedValue(null)
    vi.mocked(auth.login).mockResolvedValue({
      id: 'm-1',
      name: 'Rui',
      email: 'rui@x.com',
      role: 'motorista',
      roles: ['motorista'],
      phone: null,
      phoneVerified: false,
      customerKind: null,
    })
    window.history.pushState({}, '', '/entrar?voltar=%2Foperacao')
    const user = userEvent.setup()

    render(<App />)

    await user.type(await screen.findByLabelText(/e-mail/i), 'rui@x.com')
    await user.type(screen.getByLabelText(/senha/i), 'senha-bem-longa')
    await user.click(screen.getByRole('button', { name: /entrar/i }))

    await waitFor(() => expect(window.location.pathname).toBe('/motorista'))
  })
})

describe('Volta depois do login (ADR-0022)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(api.getVehicles).mockResolvedValue(mockVehicles)
    vi.mocked(api.getDeliveries).mockResolvedValue(mockDeliveries)
    vi.mocked(api.getStats).mockResolvedValue(mockStats)
    vi.mocked(marketplace.operationsOverview).mockResolvedValue({
      customers: 0,
      drivers: 0,
      driversPending: 0,
      operators: 1,
    })
  })

  it('a operação volta para a página do painel que tentou abrir antes do login', async () => {
    vi.mocked(auth.me).mockResolvedValue(null)
    vi.mocked(auth.login).mockResolvedValue({
      id: 'o-1',
      name: 'Operação',
      email: 'op@x.com',
      role: 'operacao',
      roles: ['operacao'],
      phone: null,
      phoneVerified: false,
      customerKind: null,
    })
    window.history.pushState({}, '', '/entrar?voltar=%2Foperacao%2Fveiculos')
    const user = userEvent.setup()

    render(<App />)

    await user.type(await screen.findByLabelText(/e-mail/i), 'op@x.com')
    await user.type(screen.getByLabelText(/senha/i), 'senha-bem-longa')
    await user.click(screen.getByRole('button', { name: /entrar/i }))

    await waitFor(() => expect(window.location.pathname).toBe('/operacao/veiculos'))
  })
})
