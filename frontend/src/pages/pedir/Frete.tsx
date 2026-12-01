import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ApiError, pedidos } from '../../api'
import { formatarCentavos } from '../../formatos'
import { usePedido } from '../../pedido/rascunho'
import { raioDaBusca } from '../../pedido/busca'
import type { Freight } from '../../types'
import LayoutPublico from '../LayoutPublico'

const INTERVALO_MS = 5000

const MapaBusca = lazy(() => import('../../components/publico/MapaBusca'))

const SITUACAO_DO_PAGAMENTO: Record<string, string> = {
  reservado: 'reservado no cartão',
  pago: 'pago',
  liberado: 'reserva desfeita',
  estornado: 'devolvido',
}

const TITULO: Record<Freight['status'], string> = {
  aguardando_pagamento: 'Falta pagar o Pix',
  buscando_motorista: 'Procurando motoristas perto de você',
  sem_motorista: 'Nenhum motorista aceitou desta vez',
  cancelado_cliente: 'Frete cancelado',
}

/** Animação enquanto ninguém aceita (no lugar do mapa, quando ele não pode ser mostrado). */
function AnimacaoBusca() {
  return (
    <svg className="lv-busca-hex" viewBox="0 0 240 240" aria-hidden="true" focusable="false">
      {[0, 1, 2].map((anel) => (
        <g key={anel} className={`lv-busca-anel lv-busca-anel--${anel}`}>
          {Array.from({ length: 6 * (anel + 1) }).map((_, i, todos) => {
            const angulo = (i / todos.length) * Math.PI * 2
            const raio = 36 * (anel + 1)
            const x = 120 + raio * Math.cos(angulo)
            const y = 120 + raio * Math.sin(angulo)
            return (
              <polygon
                key={i}
                points={Array.from({ length: 6 })
                  .map((__, k) => {
                    const a = (Math.PI / 3) * k + Math.PI / 6
                    return `${(x + 13 * Math.cos(a)).toFixed(1)},${(y + 13 * Math.sin(a)).toFixed(1)}`
                  })
                  .join(' ')}
              />
            )
          })}
        </g>
      ))}
      <circle cx={120} cy={120} r={14} className="lv-busca-centro" />
    </svg>
  )
}

/** Pix pendente: o código copia e cola, com botão de copiar, e até quando ele vale. */
function PixCopiaECola({ codigo, validoAte }: { codigo: string; validoAte?: string | null }) {
  const [copiado, setCopiado] = useState(false)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo)
      setCopiado(true)
    } catch {
      setCopiado(false)
    }
  }

  return (
    <div className="lv-pix-codigo">
      <p>
        Copie o código e pague no app do seu banco. Assim que o pagamento entrar, começamos a
        procurar o motorista.
      </p>
      <code>{codigo}</code>
      <div className="lv-pix-codigo-acoes">
        <button type="button" className="lv-botao" onClick={copiar}>
          {copiado ? 'Código copiado' : 'Copiar código Pix'}
        </button>
        {validoAte && (
          <small>
            Vale até{' '}
            {new Date(validoAte).toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </small>
        )}
      </div>
    </div>
  )
}

export default function Frete() {
  const { id = '' } = useParams()
  const [frete, setFrete] = useState<Freight | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [cancelando, setCancelando] = useState(false)
  const [semMapa, setSemMapa] = useState(false)
  const [agora, setAgora] = useState(() => Date.now())
  const aoFalharMapa = useCallback(() => setSemMapa(true), [])
  const buscando = frete?.status === 'buscando_motorista'

  // O raio depende do tempo desde o pedido: recarregar a página não volta para 1 km.
  useEffect(() => {
    if (!buscando) return
    const t = setInterval(() => setAgora(Date.now()), 5000)
    return () => clearInterval(t)
  }, [buscando])
  const local = useLocation()
  const { limpar } = usePedido()
  const concluido = (local.state as { pedidoConcluido?: boolean } | null)?.pedidoConcluido

  // Chegou aqui logo depois de pagar: o rascunho do pedido já virou frete.
  useEffect(() => {
    if (concluido) limpar()
  }, [concluido, limpar])

  useEffect(() => {
    let cancelado = false
    let espera: ReturnType<typeof setTimeout> | undefined
    const ler = () => {
      pedidos
        .frete(id)
        .then((f) => {
          if (cancelado) return
          setFrete(f)
          if (f.status === 'buscando_motorista' || f.status === 'aguardando_pagamento')
            espera = setTimeout(ler, f.status === 'aguardando_pagamento' ? 3000 : INTERVALO_MS)
        })
        .catch((e) => {
          if (!cancelado)
            setErro(e instanceof ApiError ? e.message : 'Não foi possível ler o frete.')
        })
    }
    ler()
    return () => {
      cancelado = true
      clearTimeout(espera)
    }
  }, [id])

  async function cancelar() {
    setCancelando(true)
    setErro(null)
    try {
      setFrete(await pedidos.cancelar(id))
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível cancelar agora.')
    } finally {
      setCancelando(false)
    }
  }

  return (
    <LayoutPublico>
      <section className={`lv-frete${buscando && !semMapa ? ' lv-frete--mapa' : ''}`}>
        {!frete && !erro && <p className="lv-aviso">Carregando o frete...</p>}
        {erro && (
          <p className="lv-erro" role="alert">
            {erro}
          </p>
        )}
        {frete && (
          <>
            {buscando &&
              !semMapa &&
              frete.pickup.latitude !== null &&
              frete.pickup.longitude !== null && (
                <Suspense fallback={<div className="lv-mapa-busca lv-esqueleto" />}>
                  <MapaBusca
                    latitude={frete.pickup.latitude}
                    longitude={frete.pickup.longitude}
                    raioKm={raioDaBusca(frete.createdAt, agora)}
                    aoFalhar={aoFalharMapa}
                  />
                </Suspense>
              )}
            <div className={`lv-frete-topo lv-frete-topo--${frete.status}`}>
              {buscando && semMapa && <AnimacaoBusca />}
              <h1 aria-live="polite">
                {buscando && raioDaBusca(frete.createdAt, agora) >= 3
                  ? 'Ampliando a busca'
                  : TITULO[frete.status]}
              </h1>
              {frete.status === 'buscando_motorista' && (
                <p>Avisamos assim que um motorista aceitar.</p>
              )}
              {frete.status === 'aguardando_pagamento' && frete.payment?.pixCode && (
                <PixCopiaECola
                  codigo={frete.payment.pixCode}
                  validoAte={frete.payment.pixExpiresAt}
                />
              )}
              {frete.status === 'sem_motorista' && (
                <p>
                  {frete.payment?.method === 'pix'
                    ? 'O valor do Pix volta para você automaticamente.'
                    : 'A reserva no cartão foi desfeita.'}{' '}
                  Tente de novo em alguns minutos.
                </p>
              )}
              {frete.status === 'cancelado_cliente' && (
                <p>
                  {frete.payment?.method === 'pix'
                    ? 'O valor do Pix foi devolvido.'
                    : 'A reserva no cartão foi desfeita.'}
                </p>
              )}
            </div>
            <div className="lv-frete-dados">
              <div>
                <small>Código de entrega</small>
                <strong className="lv-codigo-entrega">{frete.deliveryCode}</strong>
                <span>Passe ao motorista só quando receber a carga.</span>
              </div>
              <div>
                <small>Pagamento</small>
                <strong>{formatarCentavos(frete.totalCents)}</strong>
                <span>
                  {frete.payment?.method === 'pix'
                    ? 'Pix'
                    : `${frete.payment?.cardBrand ?? 'Cartão'} final ${frete.payment?.cardLast4 ?? ''}`}{' '}
                  · {SITUACAO_DO_PAGAMENTO[frete.payment?.status ?? ''] ?? frete.payment?.status}
                </span>
              </div>
              <div>
                <small>Trajeto</small>
                <strong>
                  {frete.pickup.street}, {frete.pickup.number}
                </strong>
                <span>
                  até {frete.dropoff.street}, {frete.dropoff.number} ·{' '}
                  {(frete.distanceMeters / 1000).toLocaleString('pt-BR')} km
                </span>
              </div>
            </div>
            <div className="lv-etapa-acoes">
              <Link to="/cliente" className="lv-botao lv-botao--contorno" viewTransition>
                Ir para meus fretes
              </Link>
              {(frete.status === 'buscando_motorista' ||
                frete.status === 'aguardando_pagamento') && (
                <button
                  type="button"
                  className="lv-botao lv-botao--perigo"
                  onClick={cancelar}
                  disabled={cancelando}
                >
                  {cancelando ? 'Cancelando...' : 'Cancelar pedido'}
                </button>
              )}
              {(frete.status === 'sem_motorista' || frete.status === 'cancelado_cliente') && (
                <Link to="/pedir/enderecos" className="lv-botao" viewTransition>
                  Pedir outro frete
                </Link>
              )}
            </div>
          </>
        )}
      </section>
    </LayoutPublico>
  )
}
