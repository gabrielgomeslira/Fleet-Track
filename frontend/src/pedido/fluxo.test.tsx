import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { auth, configuracao, marketplace, pedidos } from '../api'
import { destinoDepoisDoLogin } from '../sessao'
import { esquecerCatalogo } from './useCatalogo'
import { CHAVE_DO_RASCUNHO, enderecoVazio, rascunhoVazio, ultimaEtapaLiberada } from './rascunho'
import type { Rascunho } from './rascunho'
import { raioDaBusca } from './busca'
import { bandeiraDoCartao, cpfValido, luhnValido, mascararCep, mascararCpf } from './mascaras'
import type { Catalog, Me, QuoteResponse } from '../types'

vi.mock('../components/publico/MapaPino', () => ({
  default: () => <div data-testid="mapa-pino" />,
}))

vi.mock('../components/publico/MapaBusca', () => ({
  default: ({ raioKm }: { raioKm: number }) => <div data-testid="mapa-busca" data-raio={raioKm} />,
}))

vi.mock('../api', async (importOriginal) => {
  const real = await importOriginal<typeof import('../api')>()
  return {
    ApiError: real.ApiError,
    configuracao: vi.fn(),
    api: { getVehicles: vi.fn(), getDeliveries: vi.fn(), getStats: vi.fn() },
    auth: {
      me: vi.fn(),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      addCustomerProfile: vi.fn(),
      sendPhoneCode: vi.fn(),
      verifyPhoneCode: vi.fn(),
    },
    marketplace: { catalog: vi.fn(), operationsOverview: vi.fn(), driverOverview: vi.fn() },
    pedidos: {
      cep: vi.fn(),
      buscarEndereco: vi.fn(),
      cotar: vi.fn(),
      pedir: vi.fn(),
      meus: vi.fn().mockResolvedValue([]),
      frete: vi.fn(),
      cancelar: vi.fn(),
    },
    motoristas: { opcoes: vi.fn(), cadastro: vi.fn(), fila: vi.fn() },
  }
})

const catalogo: Catalog = {
  categories: [
    {
      slug: 'carro',
      name: 'Carro',
      maxItemLengthCm: 100,
      maxWeightKg: 200,
      maxVolumeLiters: 400,
      baseFareCents: 1500,
      perKmCents: 150,
    },
    {
      slug: 'van',
      name: 'Van',
      maxItemLengthCm: 300,
      maxWeightKg: 1200,
      maxVolumeLiters: 6000,
      baseFareCents: 5000,
      perKmCents: 300,
    },
  ],
  items: [
    {
      slug: 'caixa_p',
      name: 'Caixa P',
      volumeLiters: 30,
      weightKg: 5,
      maxLengthCm: 40,
      minCategorySlug: null,
      requiresHelper: false,
      fragile: false,
      mustStayUpright: false,
      isCustom: false,
    },
  ],
  pricing: {
    helperCents: 4000,
    perFloorCents: 1000,
    platformFeePercent: 20,
    waitPerMinuteCents: 50,
    waitToleranceMinutes: 15,
    quoteValidityMinutes: 10,
    surgeMinTenths: 10,
    surgeMaxTenths: 20,
    declaredValueMaxCents: 500000,
    helperRequiredAboveKg: 50,
    volumeSlackPercent: 30,
  },
} as Catalog

const preco = {
  baseCents: 1500,
  distanceCents: 1500,
  subtotalCents: 3000,
  surgeTenths: 10,
  surgedCents: 3000,
  helperCents: 0,
  floorsCents: 0,
  totalCents: 3000,
  platformFeeCents: 600,
  driverNetCents: 2400,
}

function cotacao(): QuoteResponse {
  return {
    id: 'q-1',
    token: 'tok',
    expiresAt: new Date(Date.now() + 9 * 60_000).toISOString(),
    result: {
      accepted: true,
      refusalReason: null,
      minCategorySlug: 'carro',
      categorySlug: 'carro',
      helperRequired: false,
      helper: false,
      totalWeightKg: 5,
      totalVolumeLiters: 39,
      maxItemLengthCm: 40,
      distanceKm: 10,
      floorsWithoutElevator: 0,
      price: preco,
    },
  }
}

function enderecoPronto(rua: string) {
  return {
    ...enderecoVazio(),
    cep: '01001-000',
    street: rua,
    number: '10',
    city: 'São Paulo',
    state: 'SP',
    latitude: -23.55,
    longitude: -46.63,
    pinConfirmed: true,
  }
}

function rascunhoCompleto(): Rascunho {
  return {
    ...rascunhoVazio(),
    pickup: enderecoPronto('Praça da Sé'),
    dropoff: enderecoPronto('Av. Paulista'),
    items: [{ slug: 'caixa_p', quantity: 2 }],
    category: 'carro',
    quote: cotacao(),
  }
}

const cliente: Me = {
  id: 'c-1',
  name: 'Ana Souza',
  email: 'ana@x.com',
  role: 'cliente',
  roles: ['cliente'],
  phone: '(**) *****-5678',
  phoneVerified: true,
  customerKind: 'pessoa',
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  esquecerCatalogo()
  vi.mocked(marketplace.catalog).mockResolvedValue(catalogo)
  vi.mocked(configuracao).mockResolvedValue({ ambiente: 'prod', contas: [], senha: null })
  vi.mocked(pedidos.meus).mockResolvedValue([])
})

describe('Pedido sem login até o fim (revisão 3)', () => {
  it('a calculadora da home leva o CEP digitado para a etapa de endereços', async () => {
    vi.mocked(auth.me).mockResolvedValue(null)
    vi.mocked(pedidos.cep).mockResolvedValue({
      cep: '01001000',
      street: 'Praça da Sé',
      district: 'Sé',
      city: 'São Paulo',
      state: 'SP',
    })
    window.history.pushState({}, '', '/')
    const user = userEvent.setup()

    render(<App />)
    await user.type(await screen.findByLabelText('De onde'), '01001-000')
    await user.click(screen.getByRole('button', { name: /ver preço/i }))

    await waitFor(() => expect(window.location.pathname).toBe('/pedir/enderecos'))
    expect(pedidos.cep).toHaveBeenCalledWith('01001000')
    await waitFor(() =>
      expect((screen.getAllByLabelText('Rua')[0] as HTMLInputElement).value).toBe('Praça da Sé'),
    )
    expect(auth.login).not.toHaveBeenCalled()
  })

  it('quem abre o pagamento sem ter preenchido nada volta para os endereços', async () => {
    vi.mocked(auth.me).mockResolvedValue(cliente)
    window.history.pushState({}, '', '/pedir/pagamento')

    render(<App />)

    await waitFor(() => expect(window.location.pathname).toBe('/pedir/enderecos'))
    expect(screen.getByRole('heading', { level: 1, name: /de onde e para onde/i })).toBeDefined()
  })

  it('sem conta, o resumo segue para a etapa de conta com o pedido guardado', async () => {
    vi.mocked(auth.me).mockResolvedValue(null)
    localStorage.setItem(CHAVE_DO_RASCUNHO, JSON.stringify(rascunhoCompleto()))
    window.history.pushState({}, '', '/pedir/resumo')
    const user = userEvent.setup()

    render(<App />)
    await user.click(await screen.findByRole('button', { name: /^continuar$/i }))

    await waitFor(() => expect(window.location.pathname).toBe('/pedir/conta'))
    expect(screen.getByRole('tab', { name: /criar conta/i })).toBeDefined()
    expect(screen.getByRole('radio', { name: /minha loja/i })).toBeDefined()
    const painel = screen.getByRole('complementary', { name: /seu frete/i })
    expect(within(painel).getByText(/praça da sé/i)).toBeDefined()
    expect(within(painel).getByText('R$ 30,00')).toBeDefined()
  })

  it('cliente com celular confirmado paga com Pix e vai para a busca do motorista', async () => {
    vi.mocked(auth.me).mockResolvedValue(cliente)
    localStorage.setItem(CHAVE_DO_RASCUNHO, JSON.stringify(rascunhoCompleto()))
    vi.mocked(pedidos.pedir).mockResolvedValue({ id: 'f-1' } as never)
    vi.mocked(pedidos.frete).mockResolvedValue({
      id: 'f-1',
      status: 'buscando_motorista',
      createdAt: new Date().toISOString(),
      totalCents: 3000,
      deliveryCode: '4821',
      distanceMeters: 10000,
      pickup: enderecoPronto('Praça da Sé'),
      dropoff: enderecoPronto('Av. Paulista'),
      payment: {
        method: 'pix',
        status: 'pago',
        amountCents: 3000,
        cardBrand: null,
        cardLast4: null,
      },
    } as never)
    window.history.pushState({}, '', '/pedir/pagamento')
    const user = userEvent.setup()

    render(<App />)
    await user.click(await screen.findByRole('radio', { name: /pix/i }))
    await user.click(screen.getByRole('button', { name: /pagar com pix/i }))

    await waitFor(() => expect(window.location.pathname).toBe('/frete/f-1'))
    expect(pedidos.pedir).toHaveBeenCalledWith('q-1', 'tok', { method: 'pix' }, [])
    expect(await screen.findByRole('heading', { name: /procurando motoristas/i })).toBeDefined()
    expect((await screen.findByTestId('mapa-busca')).getAttribute('data-raio')).toBe('1')
    expect(screen.getByText('4821')).toBeDefined()
    expect(localStorage.getItem(CHAVE_DO_RASCUNHO)).toBeNull()
  })

  it('cartão com número errado nem chega ao servidor', async () => {
    vi.mocked(auth.me).mockResolvedValue(cliente)
    localStorage.setItem(CHAVE_DO_RASCUNHO, JSON.stringify(rascunhoCompleto()))
    window.history.pushState({}, '', '/pedir/pagamento')
    const user = userEvent.setup()

    render(<App />)
    await user.type(await screen.findByLabelText(/número do cartão/i), '4111111111111112')
    await user.type(screen.getByLabelText(/nome no cartão/i), 'Ana Souza')
    await user.type(screen.getByLabelText(/cpf do titular/i), '52998224725')
    await user.type(screen.getByLabelText(/validade/i), '1230')
    await user.type(screen.getByLabelText(/cvv/i), '123')
    await user.click(screen.getByRole('button', { name: /reservar no cartão/i }))

    expect(await screen.findByText(/confira o número do cartão/i)).toBeDefined()
    expect(pedidos.pedir).not.toHaveBeenCalled()
  })

  it('o botão de pagar não fica bloqueado: sem os dados, mostra em vermelho o que falta', async () => {
    vi.mocked(auth.me).mockResolvedValue(cliente)
    localStorage.setItem(CHAVE_DO_RASCUNHO, JSON.stringify(rascunhoCompleto()))
    window.history.pushState({}, '', '/pedir/pagamento')
    const user = userEvent.setup()

    render(<App />)
    await user.click(await screen.findByRole('button', { name: /reservar no cartão/i }))

    const faltas = await screen.findByRole('alert')
    expect(faltas.textContent).toMatch(/número do cartão/i)
    expect(faltas.textContent).toMatch(/cvv/i)
    expect(screen.getByLabelText(/número do cartão/i).getAttribute('aria-invalid')).toBe('true')
    expect(pedidos.pedir).not.toHaveBeenCalled()
  })

  it('nos endereços, avançar sem o número mostra o campo certo em vermelho', async () => {
    vi.mocked(auth.me).mockResolvedValue(null)
    const r = rascunhoCompleto()
    localStorage.setItem(
      CHAVE_DO_RASCUNHO,
      JSON.stringify({ ...r, pickup: { ...r.pickup, number: '' }, quote: null }),
    )
    window.history.pushState({}, '', '/pedir/enderecos')
    const user = userEvent.setup()

    render(<App />)
    const continuar = await screen.findByRole('button', { name: /continuar para a carga/i })
    expect((continuar as HTMLButtonElement).disabled).toBe(false)
    await user.click(continuar)

    expect((await screen.findByRole('alert')).textContent).toMatch(/número da coleta/i)
    const numeros = screen.getAllByLabelText(/número/i)
    expect(numeros[0].getAttribute('aria-invalid')).toBe('true')
    expect(numeros[1].getAttribute('aria-invalid')).toBeNull()
    expect(window.location.pathname).toBe('/pedir/enderecos')

    // Mudar o número muda o lugar: o ponto do mapa precisa ser achado de novo, e a lista diz isso.
    await user.type(numeros[0], '100')
    await user.click(continuar)
    expect((await screen.findByRole('alert')).textContent).toMatch(/achar o ponto da coleta/i)
    expect(numeros[0].getAttribute('aria-invalid')).toBeNull()
  })
})

describe('Barra de dev', () => {
  it('só aparece em dev e preenche o cartão de teste no pagamento', async () => {
    vi.mocked(configuracao).mockResolvedValue({
      ambiente: 'dev',
      contas: [{ email: 'cliente@demo.levai', papel: 'cliente' }],
      senha: 'senha-demo',
    })
    vi.mocked(auth.me).mockResolvedValue(cliente)
    localStorage.setItem(CHAVE_DO_RASCUNHO, JSON.stringify(rascunhoCompleto()))
    window.history.pushState({}, '', '/pedir/pagamento')
    const user = userEvent.setup()

    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Dev' }))
    await user.click(screen.getByRole('button', { name: /cartão aprovado/i }))

    expect((screen.getByLabelText(/número do cartão/i) as HTMLInputElement).value).toBe(
      '4111 1111 1111 1111',
    )
    expect(screen.queryByText(/para testar/i)).toBeNull()
  })

  it('em prod não existe', async () => {
    vi.mocked(auth.me).mockResolvedValue(null)
    window.history.pushState({}, '', '/')

    render(<App />)
    await screen.findAllByRole('link', { name: 'Seja motorista' })

    expect(screen.queryByRole('button', { name: 'Dev' })).toBeNull()
  })
})

describe('Topo e rodapé do site', () => {
  it('tem a aba "Seja motorista" e as formas de pagamento no rodapé', async () => {
    vi.mocked(auth.me).mockResolvedValue(null)
    window.history.pushState({}, '', '/')

    render(<App />)

    const abas = await screen.findAllByRole('link', { name: 'Seja motorista' })
    expect(abas[0].getAttribute('href')).toBe('/motoristas')
    const pagamentos = screen.getByRole('list', { name: /formas de pagamento/i })
    for (const meio of ['Visa', 'Mastercard', 'Elo', 'American Express', 'Hipercard', 'Pix']) {
      expect(within(pagamentos).getByText(meio)).toBeDefined()
    }
    expect(within(pagamentos).queryByText(/boleto/i)).toBeNull()
  })
})

describe('Regras do rascunho e das máscaras', () => {
  it('libera as etapas na ordem: endereços, carga, veículo', () => {
    const r = rascunhoCompleto()
    expect(ultimaEtapaLiberada(rascunhoVazio(), [])).toBe(0)
    expect(ultimaEtapaLiberada({ ...r, items: [], quote: null }, [])).toBe(1)
    expect(ultimaEtapaLiberada({ ...r, quote: null }, [])).toBe(2)
    expect(ultimaEtapaLiberada(r, [])).toBe(5)
    // Item "outro" sem foto segura na carga.
    expect(
      ultimaEtapaLiberada(
        {
          ...r,
          items: [
            {
              slug: 'outro',
              quantity: 1,
              description: 'Bicicleta',
              lengthCm: 1,
              widthCm: 1,
              heightCm: 1,
              weightKg: 1,
            },
          ],
        },
        [],
      ),
    ).toBe(1)
  })

  it('o raio da busca cresce com o tempo desde o pedido e para em 5 km', () => {
    const criado = '2026-12-01T12:00:00Z'
    const em = (s: number) => new Date(criado).getTime() + s * 1000
    expect(raioDaBusca(criado, em(0))).toBe(1)
    expect(raioDaBusca(criado, em(45))).toBe(2)
    expect(raioDaBusca(criado, em(75))).toBe(3)
    expect(raioDaBusca(criado, em(600))).toBe(5)
    expect(raioDaBusca('data inválida')).toBe(1)
  })

  it('confere cartão, CPF e bandeira como o servidor', () => {
    expect(luhnValido('4111 1111 1111 1111')).toBe(true)
    expect(luhnValido('4111 1111 1111 1112')).toBe(false)
    expect(bandeiraDoCartao('4111')).toBe('Visa')
    expect(bandeiraDoCartao('5555')).toBe('Mastercard')
    expect(bandeiraDoCartao('3782')).toBe('American Express')
    expect(bandeiraDoCartao('6362')).toBe('Elo')
    expect(bandeiraDoCartao('6062 82')).toBe('Hipercard')
    expect(cpfValido('529.982.247-25')).toBe(true)
    expect(cpfValido('111.111.111-11')).toBe(false)
    expect(mascararCpf('52998224725')).toBe('529.982.247-25')
    expect(mascararCep('01001000')).toBe('01001-000')
  })

  it('depois do login, volta para o pedido ou para o cadastro de motorista qualquer que seja o papel', () => {
    expect(destinoDepoisDoLogin('motorista', '/pedir/pagamento')).toBe('/pedir/pagamento')
    expect(destinoDepoisDoLogin('cliente', '/motoristas/cadastro')).toBe('/motoristas/cadastro')
    expect(destinoDepoisDoLogin('cliente', '/motorista', ['cliente', 'motorista'])).toBe(
      '/motorista',
    )
    expect(destinoDepoisDoLogin('cliente', '/operacao')).toBe('/cliente')
    expect(destinoDepoisDoLogin('cliente', '//mal.com/pedir')).toBe('/cliente')
  })
})
