import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { auth, marketplace, motoristas, operacao } from './api'
import type { FreightNaOperacao, Me, OperationsOverview } from './types'

vi.mock('./api', () => ({
  configuracao: vi.fn().mockResolvedValue({ ambiente: 'prod', contas: [], senha: null }),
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
    todos: vi.fn().mockResolvedValue([]),
  },
  operacao: {
    fretes: vi.fn(),
    clientes: vi.fn().mockResolvedValue([]),
  },
}))

function pessoa(papel: Me['role'], nome: string): Me {
  return {
    id: `${papel}-1`,
    name: nome,
    email: `${papel}@x.com`,
    role: papel,
    roles: [papel],
    phone: null,
    phoneVerified: false,
    customerKind: null,
  }
}

const resumo: OperationsOverview = {
  customers: 12,
  drivers: 5,
  driversPending: 2,
  driversOnline: 3,
  operators: 1,
  freights: {
    today: 7,
    todayValueCents: 54321,
    cancelledToday: 1,
    searching: 2,
    awaitingPayment: 1,
    noDriver: 0,
  },
}

const frete: FreightNaOperacao = {
  id: 'f-1',
  status: 'buscando_motorista',
  createdAt: '2026-12-01T15:00:00Z',
  categorySlug: 'utilitario',
  helper: true,
  totalCents: 8900,
  distanceMeters: 3600,
  customer: 'Bia Loja',
  pickup: 'Praça da Sé, 100',
  dropoff: 'Av. Paulista, 1578',
  payment: { method: 'cartao', status: 'reservado' },
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(marketplace.catalog).mockResolvedValue({
    categories: [],
    items: [],
    pricing: {} as never,
  })
  vi.mocked(marketplace.operationsOverview).mockResolvedValue(resumo)
  vi.mocked(operacao.fretes).mockResolvedValue([frete])
})

describe('Painel de operação do Levaí (revisão 4)', () => {
  it('a visão geral mostra os números de hoje e os últimos fretes', async () => {
    vi.mocked(auth.me).mockResolvedValue(pessoa('operacao', 'Operação'))
    window.history.pushState({}, '', '/operacao')

    render(<App />)

    expect(await screen.findByRole('heading', { level: 1, name: 'Visão geral' })).toBeDefined()
    const kpis = await screen.findByRole('region', { name: /números de hoje/i })
    await waitFor(() => expect(within(kpis).getByText('7')).toBeDefined())
    expect(within(kpis).getByText('R$ 543,21')).toBeDefined()
    expect(within(kpis).getByText(/2 motorista|3 motorista/)).toBeDefined()
    expect(await screen.findByText('Bia Loja')).toBeDefined()
    expect(screen.getByText('Procurando motorista', { selector: '.lv-painel-tag' })).toBeDefined()
  })

  it('a barra lateral leva às telas do Levaí e não às da frota antiga', async () => {
    vi.mocked(auth.me).mockResolvedValue(pessoa('operacao', 'Operação'))
    window.history.pushState({}, '', '/operacao')
    const user = userEvent.setup()

    render(<App />)
    await screen.findByRole('heading', { level: 1, name: 'Visão geral' })

    expect(screen.queryByRole('link', { name: /telemetria/i })).toBeNull()
    await user.click(screen.getByRole('link', { name: 'Fretes' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Fretes' })).toBeDefined()
    await user.click(screen.getByRole('button', { name: 'Cancelados' }))
    await waitFor(() => expect(operacao.fretes).toHaveBeenLastCalledWith('cancelado_cliente'))

    await user.click(screen.getByRole('link', { name: 'Motoristas' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Motoristas' })).toBeDefined()
    expect(motoristas.fila).toHaveBeenCalled()

    await user.click(screen.getByRole('link', { name: 'Clientes' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Clientes' })).toBeDefined()
  })

  it('o tema escuro é opção e fica guardado', async () => {
    vi.mocked(auth.me).mockResolvedValue(pessoa('operacao', 'Operação'))
    window.history.pushState({}, '', '/operacao')
    const user = userEvent.setup()

    const { container } = render(<App />)
    await screen.findByRole('heading', { level: 1, name: 'Visão geral' })

    expect(container.querySelector('.lv-painel')?.getAttribute('data-tema')).toBe('claro')
    await user.click(screen.getByRole('button', { name: /tema escuro/i }))
    expect(container.querySelector('.lv-painel')?.getAttribute('data-tema')).toBe('escuro')
    expect(localStorage.getItem('levai.painel.tema')).toBe('escuro')
    localStorage.removeItem('levai.painel.tema')
  })

  it('rota desconhecida do painel volta para a visão geral', async () => {
    vi.mocked(auth.me).mockResolvedValue(pessoa('operacao', 'Operação'))
    window.history.pushState({}, '', '/operacao/veiculos')

    render(<App />)

    await waitFor(() => expect(window.location.pathname).toBe('/operacao'))
  })
})

describe('Sessão e papéis (ADR-0022)', () => {
  it('sem sessão, o painel de operação manda para o login guardando o caminho de volta', async () => {
    vi.mocked(auth.me).mockResolvedValue(null)
    window.history.pushState({}, '', '/operacao/fretes')

    render(<App />)

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /entrar/i })).toBeDefined()
    })
    expect(window.location.pathname).toBe('/entrar')
    expect(new URLSearchParams(window.location.search).get('voltar')).toBe('/operacao/fretes')
  })

  it('cliente que tenta abrir o painel de operação vai para a própria área', async () => {
    vi.mocked(auth.me).mockResolvedValue(pessoa('cliente', 'Ana'))
    window.history.pushState({}, '', '/operacao')

    render(<App />)

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1, name: /olá, ana/i })).toBeDefined()
    })
    expect(window.location.pathname).toBe('/cliente')
    expect(marketplace.operationsOverview).not.toHaveBeenCalled()
  })

  it('login de motorista leva para a área do motorista, nunca para um voltar de outro papel', async () => {
    vi.mocked(auth.me).mockResolvedValue(null)
    vi.mocked(auth.login).mockResolvedValue(pessoa('motorista', 'Rui'))
    window.history.pushState({}, '', '/entrar?voltar=%2Foperacao')
    const user = userEvent.setup()

    render(<App />)

    await user.type(await screen.findByLabelText(/e-mail/i), 'rui@x.com')
    await user.type(screen.getByLabelText(/senha/i), 'senha-bem-longa')
    await user.click(screen.getByRole('button', { name: /entrar/i }))

    await waitFor(() => expect(window.location.pathname).toBe('/motorista'))
  })

  it('a operação volta para a página do painel que tentou abrir antes do login', async () => {
    vi.mocked(auth.me).mockResolvedValue(null)
    vi.mocked(auth.login).mockResolvedValue(pessoa('operacao', 'Operação'))
    window.history.pushState({}, '', '/entrar?voltar=%2Foperacao%2Ffretes')
    const user = userEvent.setup()

    render(<App />)

    await user.type(await screen.findByLabelText(/e-mail/i), 'op@x.com')
    await user.type(screen.getByLabelText(/senha/i), 'senha-bem-longa')
    await user.click(screen.getByRole('button', { name: /entrar/i }))

    await waitFor(() => expect(window.location.pathname).toBe('/operacao/fretes'))
  })
})
