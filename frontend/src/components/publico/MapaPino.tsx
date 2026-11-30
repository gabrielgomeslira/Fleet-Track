import { useEffect, useRef, useState } from 'react'
import { Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { estiloMapa, MAP_TOKENS_LIGHT } from '../mapa/estiloMapa'
import { carregarConfigMapa, type MapaConfig } from '../mapa/configMapa'
import { CreditoMapa } from '../mapa/CreditoMapa'

setWorkerUrl(workerUrl)

function webGlDisponivel(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

/**
 * Mapa pequeno com um pino arrastável: o cliente confere (e corrige) o ponto exato do endereço.
 * Sem WebGL ou sem fundo de mapa, o pino continua valendo a coordenada achada pelo endereço.
 */
export default function MapaPino({
  latitude,
  longitude,
  cor = '#4A5BE0',
  aoMover,
}: {
  latitude: number
  longitude: number
  cor?: string
  aoMover: (latitude: number, longitude: number) => void
}) {
  const caixa = useRef<HTMLDivElement>(null)
  const mapa = useRef<MapLibreMap | null>(null)
  const pino = useRef<Marker | null>(null)
  const aoMoverRef = useRef(aoMover)
  const [config, setConfig] = useState<MapaConfig | null>(null)
  const [semMapa, setSemMapa] = useState(false)

  useEffect(() => {
    aoMoverRef.current = aoMover
  }, [aoMover])

  useEffect(() => {
    let cancelado = false
    carregarConfigMapa().then((c) => {
      if (!cancelado) setConfig(c)
    })
    return () => {
      cancelado = true
    }
  }, [])

  // Cria o mapa uma vez; mudanças de coordenada só movem o pino e a câmera.
  useEffect(() => {
    if (!caixa.current || !config || mapa.current) return
    if (!webGlDisponivel()) {
      setSemMapa(true)
      return
    }
    const m = new MapLibreMap({
      container: caixa.current,
      style: estiloMapa(MAP_TOKENS_LIGHT, config),
      center: [longitude, latitude],
      zoom: 16,
      maxZoom: 18,
      attributionControl: false,
    })
    m.addControl(new NavigationControl({ showCompass: false }), 'top-right')
    const p = new Marker({ color: cor, draggable: true }).setLngLat([longitude, latitude]).addTo(m)
    p.on('dragend', () => {
      const { lat, lng } = p.getLngLat()
      aoMoverRef.current(lat, lng)
    })
    mapa.current = m
    pino.current = p
    return () => {
      m.remove()
      mapa.current = null
      pino.current = null
    }
    // A coordenada inicial só importa na criação.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, cor])

  useEffect(() => {
    const p = pino.current
    if (!p) return
    const atual = p.getLngLat()
    if (Math.abs(atual.lat - latitude) > 1e-7 || Math.abs(atual.lng - longitude) > 1e-7) {
      p.setLngLat([longitude, latitude])
      mapa.current?.easeTo({ center: [longitude, latitude], duration: 400 })
    }
  }, [latitude, longitude])

  if (semMapa) {
    return (
      <p className="lv-aviso">
        Este navegador não mostra o mapa. O ponto foi achado pelo endereço: {latitude.toFixed(5)},{' '}
        {longitude.toFixed(5)}.
      </p>
    )
  }

  return (
    <div className="lv-mapa-pino">
      <div
        ref={caixa}
        className="lv-mapa-pino-mapa"
        role="img"
        aria-label="Mapa com o ponto do endereço"
      />
      <span className="lv-mapa-pino-dica">Arraste o pino se o ponto não estiver certo.</span>
      {config && <CreditoMapa credit={config.credit} desligado={config.desligado} />}
    </div>
  )
}
