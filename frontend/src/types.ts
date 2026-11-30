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
  role: Role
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

export interface DriverOverview {
  name: string
  status: 'pendente' | 'aprovado' | 'recusado'
  online: boolean
  vehicles: { id: string; category: string; plate: string; model: string }[]
}

export interface OperationsOverview {
  customers: number
  drivers: number
  driversPending: number
  operators: number
}
