import type { StyleSpecification } from 'maplibre-gl'
import type { RoutePoint } from '../../types'

/** Ids da fonte e das camadas do trajeto no estilo do mapa. */
export const FONTE_TRAJETO = 'trajeto'
export const CAMADA_LINHA = 'trajeto-linha'
export const CAMADA_CONTORNO = 'trajeto-contorno'
export const CAMADA_PONTAS = 'trajeto-pontas'
export const CAMADA_LACUNA = 'trajeto-lacuna'

/**
 * Intervalo sem posição acima do qual o trajeto é interrompido. Um rastreador manda posição a cada
 * poucos segundos; mais que isso sem sinal (túnel, área sem cobertura, aparelho desligado) e o caminho
 * real é desconhecido, então não se liga os dois pontos como se fosse estrada.
 */
export const LACUNA_MAXIMA_MS = 5 * 60_000

/** Velocidade implícita entre dois pontos acima da qual um deles é salto de GPS, não deslocamento. */
export const VELOCIDADE_IMPOSSIVEL_KMH = 250

export interface CoresTrajeto {
  linha: string
  contorno: string
  inicio: string
  fim: string
}

export interface ResumoTrajeto {
  distanciaKm: number
  duracaoMin: number
  velocidadeMax: number | null
  velocidadeMedia: number | null
  inicio: string | null
  fim: string | null
  /** Quantas vezes o sinal sumiu por mais de {@link LACUNA_MAXIMA_MS}. */
  lacunas: number
}

const RAIO_TERRA_KM = 6371

function doisDigitos(n: number): string {
  return String(n).padStart(2, '0')
}

/** Dia de hoje no fuso do navegador, no formato do `<input type="date">` (AAAA-MM-DD). */
export function hojeLocal(agora: Date = new Date()): string {
  return `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`
}

/**
 * Período de um dia inteiro no fuso do navegador, como instantes ISO (UTC). O dia vai da meia-noite
 * local até a meia-noite seguinte; a API trata o fim como aberto.
 */
export function periodoDoDia(dia: string): { from: string; to: string } | null {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dia)
  if (!partes) return null
  const [ano, mes, d] = [Number(partes[1]), Number(partes[2]) - 1, Number(partes[3])]
  const inicio = new Date(ano, mes, d)
  const fim = new Date(ano, mes, d + 1)
  if (isNaN(inicio.getTime())) return null
  return { from: inicio.toISOString(), to: fim.toISOString() }
}

/** Distância em km entre dois pontos pela fórmula de haversine. */
export function distanciaEntreKm(a: RoutePoint, b: RoutePoint): number {
  const rad = (g: number) => (g * Math.PI) / 180
  const dLat = rad(b.latitude - a.latitude)
  const dLon = rad(b.longitude - a.longitude)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2
  return 2 * RAIO_TERRA_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}

function velocidadeEntreKmH(a: RoutePoint, b: RoutePoint): number {
  const horas = (new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime()) / 3_600_000
  if (horas <= 0) return Infinity
  return distanciaEntreKm(a, b) / horas
}

/**
 * Tira saltos isolados de GPS: um ponto que exigiria velocidade impossível para chegar e para sair,
 * enquanto os vizinhos dele são coerentes entre si (o "espinho" típico de reflexo de sinal). Ordena
 * por instante e descarta coordenadas inválidas.
 */
export function limparTrajeto(pontos: RoutePoint[]): RoutePoint[] {
  const validos = pontos
    .filter(
      (p) =>
        Number.isFinite(p.latitude) &&
        Number.isFinite(p.longitude) &&
        Math.abs(p.latitude) <= 90 &&
        Math.abs(p.longitude) <= 180 &&
        !isNaN(new Date(p.recordedAt).getTime()),
    )
    .sort((a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime())

  const limpos: RoutePoint[] = []
  for (let i = 0; i < validos.length; i++) {
    const anterior = limpos[limpos.length - 1]
    const atual = validos[i]
    const proximo = validos[i + 1]
    if (anterior && proximo) {
      const chegada = velocidadeEntreKmH(anterior, atual)
      const saida = velocidadeEntreKmH(atual, proximo)
      const direto = velocidadeEntreKmH(anterior, proximo)
      if (
        chegada > VELOCIDADE_IMPOSSIVEL_KMH &&
        saida > VELOCIDADE_IMPOSSIVEL_KMH &&
        direto <= VELOCIDADE_IMPOSSIVEL_KMH
      ) {
        continue
      }
    }
    limpos.push(atual)
  }
  return limpos
}

/**
 * Divide o trajeto em trechos contínuos. Um trecho termina quando o próximo ponto chega depois de
 * {@link LACUNA_MAXIMA_MS} ou a uma distância impossível de percorrer no intervalo.
 */
export function trechosDoTrajeto(pontos: RoutePoint[]): RoutePoint[][] {
  const trechos: RoutePoint[][] = []
  let atual: RoutePoint[] = []
  for (const p of pontos) {
    const ultimo = atual[atual.length - 1]
    if (ultimo) {
      const intervalo = new Date(p.recordedAt).getTime() - new Date(ultimo.recordedAt).getTime()
      if (
        intervalo > LACUNA_MAXIMA_MS ||
        velocidadeEntreKmH(ultimo, p) > VELOCIDADE_IMPOSSIVEL_KMH
      ) {
        trechos.push(atual)
        atual = []
      }
    }
    atual.push(p)
  }
  if (atual.length) trechos.push(atual)
  return trechos
}

/** Números do trajeto: distância somada ponto a ponto, duração e velocidades (ignorando leituras nulas). */
export function resumoTrajeto(brutos: RoutePoint[]): ResumoTrajeto {
  const pontos = limparTrajeto(brutos)
  const trechos = trechosDoTrajeto(pontos)
  // Dentro de cada trecho soma o caminho; na lacuna, só a linha reta entre as pontas (o mínimo
  // que o veículo andou, já que o caminho real ali é desconhecido).
  let distanciaKm = 0
  for (let i = 1; i < pontos.length; i++) {
    distanciaKm += distanciaEntreKm(pontos[i - 1], pontos[i])
  }

  const velocidades = pontos.map((p) => p.speed).filter((v): v is number => v != null)
  const inicio = pontos[0]?.recordedAt ?? null
  const fim = pontos[pontos.length - 1]?.recordedAt ?? null
  const duracaoMin =
    inicio && fim ? Math.max(0, (new Date(fim).getTime() - new Date(inicio).getTime()) / 60_000) : 0

  return {
    distanciaKm,
    duracaoMin,
    velocidadeMax: velocidades.length ? Math.max(...velocidades) : null,
    velocidadeMedia: velocidades.length
      ? velocidades.reduce((s, v) => s + v, 0) / velocidades.length
      : null,
    inicio,
    fim,
    lacunas: Math.max(0, trechos.length - 1),
  }
}

/** Retângulo que contém o trajeto, no formato do `fitBounds` ([[oeste, sul], [leste, norte]]). */
export function limitesDoTrajeto(
  pontos: RoutePoint[],
): [[number, number], [number, number]] | null {
  const limpos = limparTrajeto(pontos)
  if (limpos.length === 0) return null
  let [oeste, sul, leste, norte] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const p of limpos) {
    oeste = Math.min(oeste, p.longitude)
    leste = Math.max(leste, p.longitude)
    sul = Math.min(sul, p.latitude)
    norte = Math.max(norte, p.latitude)
  }
  return [
    [oeste, sul],
    [leste, norte],
  ]
}

/**
 * GeoJSON do trajeto: uma linha por trecho contínuo, uma linha tracejada para cada lacuna de sinal
 * (o caminho ali é desconhecido) e os pontos de início e fim. Saltos de GPS saem antes.
 */
export function geojsonDoTrajeto(brutos: RoutePoint[]): GeoJSON.FeatureCollection {
  const pontos = limparTrajeto(brutos)
  const trechos = trechosDoTrajeto(pontos)
  const coord = (p: RoutePoint) => [p.longitude, p.latitude]
  const features: GeoJSON.Feature[] = []

  trechos.forEach((trecho, i) => {
    if (trecho.length >= 2) {
      features.push({
        type: 'Feature',
        properties: { tipo: 'linha' },
        geometry: { type: 'LineString', coordinates: trecho.map(coord) },
      })
    }
    const proximo = trechos[i + 1]
    if (proximo) {
      features.push({
        type: 'Feature',
        properties: { tipo: 'lacuna' },
        geometry: {
          type: 'LineString',
          coordinates: [coord(trecho[trecho.length - 1]), coord(proximo[0])],
        },
      })
    }
  })

  if (pontos.length >= 1) {
    features.push({
      type: 'Feature',
      properties: { tipo: 'inicio' },
      geometry: { type: 'Point', coordinates: coord(pontos[0]) },
    })
  }
  if (pontos.length >= 2) {
    features.push({
      type: 'Feature',
      properties: { tipo: 'fim' },
      geometry: { type: 'Point', coordinates: coord(pontos[pontos.length - 1]) },
    })
  }
  return { type: 'FeatureCollection', features }
}

/** Fonte e camadas do trajeto, para injetar num estilo ou adicionar a um mapa já carregado. */
export function camadasDoTrajeto(cores: CoresTrajeto) {
  return [
    {
      id: CAMADA_LACUNA,
      type: 'line' as const,
      source: FONTE_TRAJETO,
      filter: ['==', ['get', 'tipo'], 'lacuna'],
      layout: { 'line-cap': 'butt' as const },
      paint: { 'line-color': cores.linha, 'line-width': 2.5, 'line-dasharray': [2, 2] },
    },
    {
      id: CAMADA_CONTORNO,
      type: 'line' as const,
      source: FONTE_TRAJETO,
      filter: ['==', ['get', 'tipo'], 'linha'],
      layout: { 'line-join': 'round' as const, 'line-cap': 'round' as const },
      paint: { 'line-color': cores.contorno, 'line-width': 7 },
    },
    {
      id: CAMADA_LINHA,
      type: 'line' as const,
      source: FONTE_TRAJETO,
      filter: ['==', ['get', 'tipo'], 'linha'],
      layout: { 'line-join': 'round' as const, 'line-cap': 'round' as const },
      paint: { 'line-color': cores.linha, 'line-width': 4 },
    },
    {
      id: CAMADA_PONTAS,
      type: 'circle' as const,
      source: FONTE_TRAJETO,
      filter: ['in', ['get', 'tipo'], ['literal', ['inicio', 'fim']]],
      paint: {
        'circle-radius': 7,
        'circle-color': ['match', ['get', 'tipo'], 'inicio', cores.inicio, cores.fim],
        'circle-stroke-color': cores.contorno,
        'circle-stroke-width': 2,
      },
    },
  ]
}

/** Estilo base com o trajeto por cima, sem alterar o objeto recebido. */
export function estiloComTrajeto(
  base: StyleSpecification,
  pontos: RoutePoint[],
  cores: CoresTrajeto,
): StyleSpecification {
  return {
    ...base,
    sources: {
      ...base.sources,
      [FONTE_TRAJETO]: { type: 'geojson', data: geojsonDoTrajeto(pontos) },
    },
    layers: [
      ...base.layers,
      ...(camadasDoTrajeto(cores) as unknown as StyleSpecification['layers']),
    ],
  }
}
