import { describe, it, expect } from 'vitest'
import type { RoutePoint } from '../../types'
import {
  LACUNA_MAXIMA_MS,
  limparTrajeto,
  trechosDoTrajeto,
  distanciaEntreKm,
  estiloComTrajeto,
  geojsonDoTrajeto,
  hojeLocal,
  limitesDoTrajeto,
  periodoDoDia,
  resumoTrajeto,
  FONTE_TRAJETO,
} from './trajeto'

const p = (
  latitude: number,
  longitude: number,
  recordedAt: string,
  speed: number | null = 50,
): RoutePoint => ({
  latitude,
  longitude,
  speed,
  fuelLevel: 70,
  recordedAt,
})

describe('trajeto', () => {
  it('formata o dia local como AAAA-MM-DD', () => {
    expect(hojeLocal(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })

  it('período do dia vai da meia-noite local à seguinte', () => {
    const periodo = periodoDoDia('2026-11-20')!
    expect(new Date(periodo.from).getTime()).toBe(new Date(2026, 10, 20).getTime())
    expect(new Date(periodo.to).getTime()).toBe(new Date(2026, 10, 21).getTime())
    expect(periodoDoDia('20/11/2026')).toBeNull()
    expect(periodoDoDia('')).toBeNull()
  })

  it('mede 1 grau de latitude como cerca de 111 km', () => {
    expect(distanciaEntreKm(p(0, 0, ''), p(1, 0, ''))).toBeCloseTo(111.19, 1)
  })

  it('resume distância, duração e velocidades, ignorando leituras nulas', () => {
    const resumo = resumoTrajeto([
      p(0, 0, '2026-11-20T10:00:00Z', 40),
      p(0.5, 0, '2026-11-20T10:45:00Z', null),
      p(1, 0, '2026-11-20T11:30:00Z', 80),
    ])
    expect(resumo.distanciaKm).toBeCloseTo(111.19, 1)
    expect(resumo.duracaoMin).toBe(90)
    expect(resumo.velocidadeMax).toBe(80)
    expect(resumo.velocidadeMedia).toBe(60)
  })

  it('sem pontos não inventa números', () => {
    expect(resumoTrajeto([])).toEqual({
      distanciaKm: 0,
      duracaoMin: 0,
      velocidadeMax: null,
      velocidadeMedia: null,
      inicio: null,
      fim: null,
      lacunas: 0,
    })
    expect(limitesDoTrajeto([])).toBeNull()
  })

  it('limites cobrem todos os pontos', () => {
    expect(
      limitesDoTrajeto([p(-23, -46, '2026-11-20T10:00:00Z'), p(-22, -47, '2026-11-20T11:00:00Z')]),
    ).toEqual([
      [-47, -23],
      [-46, -22],
    ])
  })

  it('geojson traz a linha em [lon, lat] e as pontas de início e fim', () => {
    const geo = geojsonDoTrajeto([
      p(-23, -46, '2026-11-20T10:00:00Z'),
      p(-23.01, -46.01, '2026-11-20T10:02:00Z'),
    ])
    expect(geo.features.map((f) => f.properties?.tipo)).toEqual(['linha', 'inicio', 'fim'])
    expect(geo.features[0].geometry).toEqual({
      type: 'LineString',
      coordinates: [
        [-46, -23],
        [-46.01, -23.01],
      ],
    })
    expect(
      geojsonDoTrajeto([p(-23, -46, '2026-11-20T10:00:00Z')]).features.map(
        (f) => f.properties?.tipo,
      ),
    ).toEqual(['inicio'])
  })

  it('estilo com trajeto acrescenta fonte e camadas sem mexer no estilo base', () => {
    const base = {
      version: 8 as const,
      sources: {},
      layers: [{ id: 'background', type: 'background' as const }],
    }
    const estilo = estiloComTrajeto(base, [p(0, 0, ''), p(1, 1, '')], {
      linha: '#0f0',
      contorno: '#000',
      inicio: '#00f',
      fim: '#f00',
    })
    expect(Object.keys(estilo.sources)).toEqual([FONTE_TRAJETO])
    expect(estilo.layers.map((l) => l.id)).toEqual([
      'background',
      'trajeto-lacuna',
      'trajeto-contorno',
      'trajeto-linha',
      'trajeto-pontas',
    ])
    expect(base.layers).toHaveLength(1)
    expect(base.sources).toEqual({})
  })

  it('tira salto isolado de GPS e mantém o deslocamento real', () => {
    const pontos = [
      p(-23.0, -46.0, '2026-11-20T10:00:00Z'),
      p(-23.001, -46.0, '2026-11-20T10:00:30Z'),
      p(-22.0, -45.0, '2026-11-20T10:01:00Z'), // ~150 km em 30 s: espinho
      p(-23.002, -46.0, '2026-11-20T10:01:30Z'),
    ]
    expect(limparTrajeto(pontos).map((x) => x.latitude)).toEqual([-23.0, -23.001, -23.002])
  })

  it('ordena por instante e descarta coordenada inválida', () => {
    const pontos = [
      p(-23.002, -46.0, '2026-11-20T10:01:00Z'),
      p(Number.NaN, -46.0, '2026-11-20T10:00:45Z'),
      p(-23.0, -46.0, '2026-11-20T10:00:00Z'),
    ]
    expect(limparTrajeto(pontos).map((x) => x.latitude)).toEqual([-23.0, -23.002])
  })

  it('interrompe o trajeto quando o sinal some por mais de 5 minutos', () => {
    const inicio = new Date('2026-11-20T10:00:00Z').getTime()
    const em = (ms: number) => new Date(inicio + ms).toISOString()
    const pontos = [
      p(-23.0, -46.0, em(0)),
      p(-23.001, -46.0, em(30_000)),
      p(-23.05, -46.0, em(30_000 + LACUNA_MAXIMA_MS + 1)),
      p(-23.051, -46.0, em(60_000 + LACUNA_MAXIMA_MS + 1)),
    ]
    expect(trechosDoTrajeto(pontos).map((t) => t.length)).toEqual([2, 2])

    const geo = geojsonDoTrajeto(pontos)
    expect(geo.features.map((f) => f.properties?.tipo)).toEqual([
      'linha',
      'lacuna',
      'linha',
      'inicio',
      'fim',
    ])
    expect(resumoTrajeto(pontos).lacunas).toBe(1)
  })

  it('sem lacuna, o trajeto é um trecho só', () => {
    const pontos = [
      p(-23.0, -46.0, '2026-11-20T10:00:00Z'),
      p(-23.001, -46.0, '2026-11-20T10:04:00Z'),
    ]
    expect(trechosDoTrajeto(pontos)).toHaveLength(1)
    expect(resumoTrajeto(pontos).lacunas).toBe(0)
  })
})
