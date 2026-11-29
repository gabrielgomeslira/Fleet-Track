import type { ComponentType, CSSProperties } from 'react'
import {
  Movement,
  PauseOutline,
  Tools,
  Time,
  DeliveryTruck,
  CheckmarkOutline,
  CloseOutline,
  CheckmarkFilled,
  MisuseOutline,
  WarningAlt,
} from '@carbon/icons-react'

export type CarbonTagType =
  | 'red'
  | 'magenta'
  | 'purple'
  | 'blue'
  | 'cyan'
  | 'teal'
  | 'green'
  | 'gray'
  | 'cool-gray'
  | 'warm-gray'
  | 'high-contrast'

export type StatusTone = 'info' | 'warning' | 'danger' | 'success' | 'neutral'

export interface StatusConfig {
  label: string
  tagType: CarbonTagType
  icon: ComponentType<{
    size?: number
    className?: string
    'aria-hidden'?: boolean
    style?: CSSProperties
  }>
  /** Tom do chip ORRERY (ADR-0021): info = sistema trabalhando, warning = alguém precisa agir */
  tone: StatusTone
  className?: string
  chartColor?: string
  mapMarkerColor?: string
}

export const STATUS_CONFIG: Record<string, StatusConfig> = {
  em_rota: {
    label: 'Em Rota',
    tagType: 'cyan',
    tone: 'info',
    icon: Movement,
    chartColor: 'var(--ft-chart-enroute)',
    mapMarkerColor: 'var(--ft-map-marker-enroute)',
  },
  parado: {
    label: 'Parado',
    tagType: 'gray',
    tone: 'warning',
    icon: PauseOutline,
    chartColor: 'var(--ft-chart-stopped)',
    mapMarkerColor: 'var(--ft-map-marker-stopped)',
  },
  manutencao: {
    label: 'Manutenção',
    tagType: 'red',
    tone: 'danger',
    icon: Tools,
    chartColor: 'var(--ft-chart-maintenance)',
    mapMarkerColor: 'var(--ft-map-marker-maintenance)',
  },
  pendente: {
    label: 'Pendente',
    tagType: 'purple',
    tone: 'neutral',
    icon: Time,
  },
  em_transito: {
    label: 'Em Trânsito',
    tagType: 'cyan',
    tone: 'info',
    icon: DeliveryTruck,
  },
  entregue: {
    label: 'Entregue',
    tagType: 'green',
    tone: 'success',
    icon: CheckmarkOutline,
  },
  cancelado: {
    label: 'Cancelado',
    tagType: 'red',
    tone: 'danger',
    icon: CloseOutline,
  },
  ativa: {
    label: 'Ativa',
    tagType: 'green',
    tone: 'success',
    icon: CheckmarkFilled,
  },
  revogada: {
    label: 'Revogada',
    tagType: 'red',
    tone: 'danger',
    icon: MisuseOutline,
  },
  'cadastro:escrever': {
    label: 'Dado Pessoal',
    tagType: 'magenta',
    tone: 'warning',
    icon: WarningAlt,
  },
}

/**
 * Obtém a configuração visual de um status operacional (rótulo, tagType Carbon, ícone e cores).
 * Valor desconhecido retorna rótulo cru, type="gray" e ícone genérico sem lançar erro.
 */
export function getStatusConfig(status?: string | null): StatusConfig {
  if (!status) {
    return {
      label: 'Sem status',
      tagType: 'gray',
      tone: 'neutral',
      icon: WarningAlt,
    }
  }

  const normalizado = status.trim().toLowerCase()
  if (Object.prototype.hasOwnProperty.call(STATUS_CONFIG, normalizado)) {
    return STATUS_CONFIG[normalizado]
  }

  return {
    label: status,
    tagType: 'gray',
    tone: 'neutral',
    icon: WarningAlt,
  }
}
