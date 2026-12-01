export interface Vehicle {
  id: string
  plate: string
  model: string
  driverName: string
  status: string
  latitude: number | null
  longitude: number | null
  speed: number | null
  fuelLevel: number | null
  updatedAt: string
  lastSignalAt?: string | null
}

export interface Delivery {
  id: string
  vehicleId: string
  vehiclePlate: string
  origin: string
  destination: string
  status: string
  createdAt: string
  deliveredAt: string | null
}

export interface TelemetryRecord {
  id: string
  latitude: number
  longitude: number
  speed: number | null
  fuelLevel: number | null
  recordedAt: string
}

export interface DashboardStats {
  totalVehicles: number
  enRoute: number
  stopped: number
  maintenance: number
  totalDeliveries: number
  delivered: number
  inTransit: number
  pending: number
  cancelled: number
  avgSpeed: number | null
  deliveryRate: number
  deliveriesPerDay: { date: string; count: number }[]
}

export interface RoutePoint {
  latitude: number
  longitude: number
  speed: number | null
  fuelLevel: number | null
  recordedAt: string
}

export interface VehicleRoute {
  from: string
  to: string
  truncated: boolean
  points: RoutePoint[]
}

/** Papéis do Levaí, como o contrato da API os escreve (ADR-0022). */
export type Role = 'cliente' | 'motorista' | 'operacao'

export interface Me {
  id: string
  name: string
  email: string
  /** Papel principal (a área aberta por padrão). */
  role: Role
  /** Todos os perfis da conta: cliente e motorista podem se somar. */
  roles: Role[]
  phone: string | null
  phoneVerified: boolean
  customerKind: 'pessoa' | 'loja' | null
}

export interface VehicleCategory {
  slug: string
  name: string
  maxItemLengthCm: number
  maxWeightKg: number
  maxVolumeLiters: number
  baseFareCents: number
  perKmCents: number
}

export interface CatalogItem {
  slug: string
  name: string
  volumeLiters: number
  weightKg: number
  maxLengthCm: number
  minCategorySlug: string | null
  requiresHelper: boolean
  fragile: boolean
  mustStayUpright: boolean
  isCustom: boolean
}

export interface Catalog {
  categories: VehicleCategory[]
  items: CatalogItem[]
  pricing: {
    helperCents: number
    perFloorCents: number
    platformFeePercent: number
    waitPerMinuteCents: number
    waitToleranceMinutes: number
    quoteValidityMinutes: number
    surgeMinTenths: number
    surgeMaxTenths: number
    declaredValueMaxCents: number
    helperRequiredAboveKg: number
    volumeSlackPercent: number
  }
}

export interface CustomerOverview {
  name: string
}

export type DriverStatus = 'rascunho' | 'em_analise' | 'precisa_corrigir' | 'aprovado' | 'recusado'

export interface DriverOverview {
  name: string
  status: DriverStatus
  online: boolean
  vehicles: { id: string; category: string; plate: string; model: string }[]
}

export interface OperationsOverview {
  customers: number
  drivers: number
  driversPending: number
  driversOnline: number
  operators: number
  freights: {
    today: number
    todayValueCents: number
    cancelledToday: number
    searching: number
    awaitingPayment: number
    noDriver: number
  }
}

/** Frete na lista do painel de operação. */
export interface FreightNaOperacao {
  id: string
  status: Freight['status']
  createdAt: string
  categorySlug: string
  helper: boolean
  totalCents: number
  distanceMeters: number
  customer: string
  pickup: string
  dropoff: string
  payment: { method: 'cartao' | 'pix'; status: string } | null
}

export interface ClienteNaOperacao {
  id: string
  name: string
  email: string
  createdAt: string
  phoneVerified: boolean
  kind: 'pessoa' | 'loja'
  companyName: string | null
  freights: number
}

// ---- Pedido (revisão 3) ----

export type PlaceType = 'casa' | 'predio' | 'loja' | 'galpao'

export interface Address {
  cep: string
  street: string
  number: string
  complement: string
  district: string
  city: string
  state: string
  latitude: number | null
  longitude: number | null
  placeType: PlaceType
  floor: number
  hasElevator: boolean
  /** O cliente conferiu o pino no mapa. */
  pinConfirmed: boolean
}

export interface CargoLine {
  slug: string
  quantity: number
  description?: string
  lengthCm?: number
  widthCm?: number
  heightCm?: number
  weightKg?: number
}

export interface PriceBreakdown {
  baseCents: number
  distanceCents: number
  subtotalCents: number
  surgeTenths: number
  surgedCents: number
  helperCents: number
  floorsCents: number
  totalCents: number
  platformFeeCents: number
  driverNetCents: number
}

export interface QuoteResult {
  accepted: boolean
  refusalReason: string | null
  minCategorySlug: string | null
  categorySlug: string | null
  helperRequired: boolean
  helper: boolean
  totalWeightKg: number
  totalVolumeLiters: number
  maxItemLengthCm: number
  distanceKm: number
  floorsWithoutElevator: number
  price: PriceBreakdown | null
}

export interface QuoteResponse {
  id: string
  token: string
  expiresAt: string
  result: QuoteResult
}

export interface Freight {
  id: string
  status: 'aguardando_pagamento' | 'buscando_motorista' | 'sem_motorista' | 'cancelado_cliente'
  createdAt: string
  cancelledAt: string | null
  categorySlug: string
  helper: boolean
  fragile: boolean
  declaredValueCents: number
  distanceMeters: number
  totalCents: number
  deliveryCode: string
  pickup: Address
  dropoff: Address
  items: CargoLine[]
  quote: QuoteResult
  payment: {
    method: 'cartao' | 'pix'
    status: string
    amountCents: number
    cardBrand: string | null
    cardLast4: string | null
    /** Pix pendente: código copia e cola e até quando vale. */
    pixCode?: string | null
    pixExpiresAt?: string | null
  } | null
  photoCount: number
}

export interface PriceExample {
  description: string
  distanceKm: number
  category: string
  helper: boolean
  price: PriceBreakdown
}

export interface PriceExamples {
  customer: PriceExample
  store: PriceExample
  driver: PriceExample
}

// ---- Cadastro do motorista (revisão 3) ----

export interface DriverOnboarding {
  status: DriverStatus
  reviewNote: string | null
  submittedAt: string | null
  personal: { cpf: string | null; birthDate: string | null; city: string | null }
  license: {
    number: string | null
    category: string | null
    expiresOn: string | null
    hasEar: boolean
  }
  vehicle: { category: string; plate: string; model: string; year: number | null } | null
  payout: { hasPixKey: boolean }
  documents: { id: string; kind: string; contentType: string; sizeBytes: number }[]
  missing: string[]
}

export interface OnboardingOptions {
  cities: string[]
  licenseCategories: string[]
  minimumAge: number
  maxVehicleAgeYears: number
  documentKinds: string[]
}

export interface DriverInQueue {
  userId: string
  name: string
  email: string
  online?: boolean
  onboarding: DriverOnboarding
}
