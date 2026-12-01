import { useEffect, useRef, useState } from 'react'
import { Map as MapLibreMap, Marker, setWorkerUrl } from 'maplibre-gl'
import type { GeoJSONSource, LngLatBoundsLike } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { estiloMapa, MAP_TOKENS_LIGHT } from '../mapa/estiloMapa'
import { carregarConfigMapa, type MapaConfig } from '../mapa/configMapa'
import { CreditoMapa } from '../mapa/CreditoMapa'
import { webGlDisponivel } from './webgl'

setWorkerUrl(workerUrl)

const AZUL = '#4A5BE0'
const LARANJA = '#FF8A3D'

/** Círculo (polígono de 64 lados) com raio em km em volta de um ponto. */
function circulo(lat: number, lng: number, km: number): GeoJSON.Feature<GeoJSON.Polygon> {
  const pontos: [number, number][] = []
  const dLat = km / 110.574
  const dLng = km / (111.32 * Math.cos((lat * Math.PI) / 180))
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2
    pontos.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)])
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [pontos] } }
}

/** Folga para o cartão que fica por cima da parte de baixo do mapa. */
const MARGEM = { top: 24, right: 24, bottom: 96, left: 24 }

function limites(lat: number, lng: number, km: number): LngLatBoundsLike {
  const dLat = km / 110.574
  const dLng = km / (111.32 * Math.cos((lat * Math.PI) / 180))
  return [
    [lng - dLng, lat - dLat],
    [lng + dLng, lat + dLat],
  ]
}

/**
 * Mapa da espera: o ponto de coleta e a área onde estamos procurando motorista, que cresce com o
 * tempo. Com movimento reduzido, o CSS tira a onda e o círculo só troca de tamanho. Devolve `false` em
 * `aoFalhar` quando não dá para mostrar mapa (sem WebGL ou fundo desligado).
 */
export default function MapaBusca({
  latitude,
  longitude,
  raioKm,
  aoFalhar,
}: {
  latitude: number
  longitude: number
  raioKm: number
  aoFalhar: () => void
}) {
  const caixa = useRef<HTMLDivElement>(null)
  const mapa = useRef<MapLibreMap | null>(null)
  const raioRef = useRef(raioKm)
  const [config, setConfig] = useState<MapaConfig | null>(null)

  useEffect(() => {
    raioRef.current = raioKm
  }, [raioKm])

  useEffect(() => {
    let cancelado = false
    carregarConfigMapa().then((c) => {
      if (cancelado) return
      if (c.desligado || !webGlDisponivel()) aoFalhar()
      else setConfig(c)
    })
    return () => {
      cancelado = true
    }
  }, [aoFalhar])

  useEffect(() => {
    if (!caixa.current || !config) return
    const m = new MapLibreMap({
      container: caixa.current,
      style: estiloMapa(MAP_TOKENS_LIGHT, config),
      bounds: limites(latitude, longitude, raioRef.current * 1.1),
      fitBoundsOptions: { padding: MARGEM },
      maxZoom: 16,
      attributionControl: false,
      interactive: false,
    })
    // A onda é um elemento HTML animado por CSS, centrado na coleta: animar o GeoJSON a cada
    // quadro entope o worker do mapa e o círculo da área nem chega a ser desenhado.
    const onda = document.createElement('div')
    onda.className = 'lv-onda'
    onda.setAttribute('aria-hidden', 'true')
    // O MapLibre posiciona o marcador com transform; a animação fica num filho, para não brigar.
    onda.appendChild(document.createElement('span'))
    new Marker({ element: onda }).setLngLat([longitude, latitude]).addTo(m)
    new Marker({ color: LARANJA }).setLngLat([longitude, latitude]).addTo(m)
    const ajustarOnda = () => {
      const metrosPorPixel =
        (156543.03392 * Math.cos((latitude * Math.PI) / 180)) / 2 ** m.getZoom()
      const px = Math.round((raioRef.current * 1000) / metrosPorPixel)
      onda.style.setProperty('--raio-px', `${px}px`)
    }
    m.on('zoom', ajustarOnda)
    ajustarOnda()

    m.on('load', () => {
      m.addSource('busca', { type: 'geojson', data: circulo(latitude, longitude, raioRef.current) })
      m.addLayer({
        id: 'busca-area',
        type: 'fill',
        source: 'busca',
        paint: { 'fill-color': AZUL, 'fill-opacity': 0.12 },
      })
      m.addLayer({
        id: 'busca-borda',
        type: 'line',
        source: 'busca',
        paint: { 'line-color': AZUL, 'line-width': 2, 'line-opacity': 0.6 },
      })
    })
    mapa.current = m
    // Para inspeção nos testes de navegador, como o __routeMap do trajeto.
    ;(window as unknown as { __mapaBusca?: MapLibreMap }).__mapaBusca = m
    return () => {
      delete (window as unknown as { __mapaBusca?: MapLibreMap }).__mapaBusca
      m.remove()
      mapa.current = null
    }
  }, [config, latitude, longitude])

  // Raio novo: o círculo cresce e a câmera se afasta para caber.
  useEffect(() => {
    const m = mapa.current
    if (!m) return
    const fonte = m.getSource('busca') as GeoJSONSource | undefined
    // Antes do 'load' a fonte ainda não existe; ela nasce com o raio atual (raioRef).
    fonte?.setData(circulo(latitude, longitude, raioKm))
    m.fitBounds(limites(latitude, longitude, raioKm * 1.1), { padding: MARGEM, duration: 1200 })
  }, [raioKm, latitude, longitude])

  return (
    <div className="lv-mapa-busca">
      <div
        ref={caixa}
        className="lv-mapa-busca-mapa"
        role="img"
        aria-label="Mapa da área de busca em volta da coleta"
      />
      {config && <CreditoMapa credit={config.credit} desligado={config.desligado} />}
    </div>
  )
}
