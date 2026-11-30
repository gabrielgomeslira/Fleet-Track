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
async function post<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'levai' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) await falha(res)
  return res.status === 204 ? (undefined as T) : res.json()
}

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
  register: (name: string, email: string, password: string, role: Exclude<Role, 'operacao'>) =>
    post<Me>('/v1/auth/register', { name, email, password, role }),
  logout: () => post<void>('/v1/auth/logout'),
}

export const marketplace = {
  catalog: () => get<Catalog>('/v1/catalog'),
  customerOverview: () => get<CustomerOverview>('/v1/customer/overview'),
  driverOverview: () => get<DriverOverview>('/v1/driver/overview'),
  operationsOverview: () => get<OperationsOverview>('/v1/operations/overview'),
}
