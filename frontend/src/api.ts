import type {
  Vehicle,
  Delivery,
  DashboardStats,
  TelemetryRecord,
  VehicleRoute,
  Me,
  Role,
  Catalog,
  CustomerOverview,
  DriverOverview,
  OperationsOverview,
  QuoteResponse,
  Freight,
  DriverOnboarding,
  OnboardingOptions,
  DriverInQueue,
  Address,
  CargoLine,
} from './types'

const BASE = '/api'

/** Erro da API com o status e a mensagem do Problem Details, quando houver. */
export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: Record<string, string[]>

  constructor(status: number, message: string, fieldErrors: Record<string, string[]> = {}) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

async function falha(res: Response): Promise<never> {
  let mensagem = `HTTP ${res.status}`
  let campos: Record<string, string[]> = {}
  try {
    const corpo = await res.json()
    if (typeof corpo?.detail === 'string') mensagem = corpo.detail
    else if (typeof corpo?.title === 'string') mensagem = corpo.title
    if (corpo?.errors && typeof corpo.errors === 'object') campos = corpo.errors
  } catch {
    // corpo vazio ou sem JSON: fica a mensagem com o status
  }
  throw new ApiError(res.status, mensagem, campos)
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`)
  if (!res.ok) await falha(res)
  return res.json()
}

/**
 * Escrita na v1: mesma origem (o cookie de sessão vai junto) e o cabeçalho que o backend exige
 * contra CSRF (ADR-0004).
 */
async function escrever<T>(metodo: 'POST' | 'PUT', path: string, body?: unknown): Promise<T> {
  const formulario = body instanceof FormData
  const res = await fetch(`${BASE}${path}`, {
    method: metodo,
    credentials: 'same-origin',
    // Com FormData o navegador monta o Content-Type (multipart com boundary) sozinho.
    headers: formulario
      ? { 'X-Requested-With': 'levai' }
      : { 'Content-Type': 'application/json', 'X-Requested-With': 'levai' },
    body: body === undefined ? undefined : formulario ? body : JSON.stringify(body),
  })
  if (!res.ok) await falha(res)
  return res.status === 204 ? (undefined as T) : res.json()
}

const post = <T>(path: string, body?: unknown) => escrever<T>('POST', path, body)
const put = <T>(path: string, body?: unknown) => escrever<T>('PUT', path, body)

export const api = {
  getVehicles: () => get<Vehicle[]>('/vehicles'),
  getDeliveries: (status?: string) =>
    get<Delivery[]>(`/deliveries${status ? `?status=${status}` : ''}`),
  getStats: () => get<DashboardStats>('/dashboard/stats'),
  getTelemetry: (vehicleId: string) => get<TelemetryRecord[]>(`/telemetry/${vehicleId}`),
  getRoute: (vehicleId: string, from: string, to: string) =>
    get<VehicleRoute>(
      `/telemetry/${vehicleId}/route?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    ),
}

export const auth = {
  /** Sessão atual, ou `null` sem sessão (401). */
  me: async (): Promise<Me | null> => {
    try {
      return await get<Me>('/v1/auth/me')
    } catch (erro) {
      if (erro instanceof ApiError && erro.status === 401) return null
      throw erro
    }
  },
  login: (email: string, password: string) => post<Me>('/v1/auth/login', { email, password }),
  register: (
    name: string,
    email: string,
    password: string,
    role: Exclude<Role, 'operacao'>,
    loja?: { cnpj: string; companyName: string },
  ) =>
    post<Me>('/v1/auth/register', {
      name,
      email,
      password,
      role,
      customerKind: loja ? 'loja' : 'pessoa',
      cnpj: loja?.cnpj,
      companyName: loja?.companyName,
    }),
  logout: () => post<void>('/v1/auth/logout'),
  addCustomerProfile: (loja?: { cnpj: string; companyName: string }) =>
    post<Me>('/v1/customer/profile', {
      customerKind: loja ? 'loja' : 'pessoa',
      cnpj: loja?.cnpj,
      companyName: loja?.companyName,
    }),
  addDriverProfile: () => post<Me>('/v1/driver/profile'),
  sendPhoneCode: (phone: string) =>
    post<{ sentTo: string; expiresInMinutes: number; demoCode?: string }>('/v1/auth/phone/send', {
      phone,
    }),
  verifyPhoneCode: (code: string) => post<Me>('/v1/auth/phone/verify', { code }),
}

/** O que o servidor recebe para cotar: endereços sem os campos que só a tela usa. */
function enderecoParaApi(a: Address) {
  return {
    cep: a.cep || null,
    street: a.street,
    number: a.number,
    complement: a.complement || null,
    district: a.district || null,
    city: a.city,
    state: a.state,
    latitude: a.latitude,
    longitude: a.longitude,
    placeType: a.placeType,
    floor: a.placeType === 'predio' ? a.floor : 0,
    hasElevator: a.placeType === 'predio' ? a.hasElevator : false,
  }
}

export interface PedidoDeCotacao {
  pickup: Address
  dropoff: Address
  items: CargoLine[]
  category: string | null
  helper: boolean
  fragile: boolean
  declaredValueCents: number
}

export interface Cartao {
  number: string
  holderName: string
  holderCpf: string
  expMonth: number
  expYear: number
  cvv: string
}

export interface Configuracao {
  ambiente: 'dev' | 'prod'
  contas: { email: string; papel: string }[]
  senha: string | null
}

/** Ambiente da API: o site é o mesmo em dev e prod; só a barra de dev depende disto. */
export async function configuracao(): Promise<Configuracao> {
  const c = await get<Partial<Configuracao>>('/v1/config')
  return {
    ambiente: c.ambiente === 'dev' ? 'dev' : 'prod',
    contas: c.contas ?? [],
    senha: c.senha ?? null,
  }
}

export const pedidos = {
  cep: (cep: string) =>
    get<{ cep: string; street: string; district: string; city: string; state: string }>(
      `/v1/geo/cep/${encodeURIComponent(cep)}`,
    ),
  buscarEndereco: (q: string) =>
    get<{ latitude: number; longitude: number; label: string }>(
      `/v1/geo/search?q=${encodeURIComponent(q)}`,
    ),
  cotar: (p: PedidoDeCotacao) =>
    post<QuoteResponse>('/v1/quotes', {
      pickup: enderecoParaApi(p.pickup),
      dropoff: enderecoParaApi(p.dropoff),
      items: p.items,
      category: p.category,
      helper: p.helper,
      fragile: p.fragile,
      declaredValueCents: p.declaredValueCents,
    }),
  pedir: (
    quoteId: string,
    quoteToken: string,
    pagamento: { method: 'cartao'; card: Cartao } | { method: 'pix' },
    fotos: File[],
  ) => {
    const form = new FormData()
    form.append('data', JSON.stringify({ quoteId, quoteToken, payment: pagamento }))
    fotos.forEach((f) => form.append('photos', f))
    return post<Freight>('/v1/freights', form)
  },
  meus: () => get<Freight[]>('/v1/freights'),
  frete: (id: string) => get<Freight>(`/v1/freights/${id}`),
  cancelar: (id: string) => post<Freight>(`/v1/freights/${id}/cancel`),
  /** Só existe em dev (a barra de dev); em prod responde 404. */
  pagarPixEmDev: (id: string) => post<void>(`/v1/dev/freights/${id}/pix-paid`),
}

export const motoristas = {
  opcoes: () => get<OnboardingOptions>('/v1/driver/onboarding/options'),
  cadastro: () => get<DriverOnboarding>('/v1/driver/onboarding'),
  dadosPessoais: (d: { cpf: string; birthDate: string; city: string }) =>
    put<DriverOnboarding>('/v1/driver/onboarding/personal', d),
  cnh: (d: { number: string; category: string; expiresOn: string; hasEar: boolean }) =>
    put<DriverOnboarding>('/v1/driver/onboarding/license', d),
  veiculo: (d: { category: string; plate: string; model: string; year: number }) =>
    put<DriverOnboarding>('/v1/driver/onboarding/vehicle', d),
  repasse: (pixKey: string) => put<DriverOnboarding>('/v1/driver/onboarding/payout', { pixKey }),
  documento: (tipo: string, arquivo: File) => {
    const form = new FormData()
    form.append('file', arquivo)
    return post<DriverOnboarding>(`/v1/driver/onboarding/documents/${tipo}`, form)
  },
  enviar: () => post<DriverOnboarding>('/v1/driver/onboarding/submit'),
  fila: () => get<DriverInQueue[]>('/v1/operations/drivers'),
  urlDocumento: (userId: string, docId: string) =>
    `${BASE}/v1/operations/drivers/${userId}/documents/${docId}`,
  analisar: (userId: string, decision: 'aprovar' | 'corrigir' | 'recusar', note?: string) =>
    post<{ userId: string; status: string }>(`/v1/operations/drivers/${userId}/review`, {
      decision,
      note,
    }),
}

export const marketplace = {
  catalog: () => get<Catalog>('/v1/catalog'),
  customerOverview: () => get<CustomerOverview>('/v1/customer/overview'),
  driverOverview: () => get<DriverOverview>('/v1/driver/overview'),
  operationsOverview: () => get<OperationsOverview>('/v1/operations/overview'),
}
