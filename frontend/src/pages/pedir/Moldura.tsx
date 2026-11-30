import type { ReactNode } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { formatarCentavos } from '../../formatos'
import { ETAPAS, ultimaEtapaLiberada, usePedido } from '../../pedido/rascunho'
import { useCatalogo } from '../../pedido/useCatalogo'
import type { Address } from '../../types'
import LayoutPublico from '../LayoutPublico'

function linhaDoEndereco(a: Address): string {
  if (!a.street) return 'A definir'
  return `${a.street}, ${a.number || 's/n'}${a.district ? ` · ${a.district}` : ''}`
}

/** Painel lateral "Seu frete": o que já foi escolhido, para o cliente não perder o fio do pedido. */
function SeuFrete() {
  const { rascunho } = usePedido()
  const { catalogo } = useCatalogo()
  const nomeDoItem = (slug: string) => catalogo?.items.find((i) => i.slug === slug)?.name ?? slug
  const categoria = catalogo?.categories.find((c) => c.slug === rascunho.category)
  const preco = rascunho.quote?.result.accepted ? rascunho.quote.result.price : null

  return (
    <aside className="lv-seu-frete" aria-label="Seu frete">
      <h2>Seu frete</h2>
      <ol className="lv-trajeto">
        <li>
          <span className="lv-trajeto-ponto lv-trajeto-ponto--coleta" aria-hidden="true" />
          <small>Coleta</small>
          <span>{linhaDoEndereco(rascunho.pickup)}</span>
        </li>
        <li>
          <span className="lv-trajeto-ponto lv-trajeto-ponto--entrega" aria-hidden="true" />
          <small>Entrega</small>
          <span>{linhaDoEndereco(rascunho.dropoff)}</span>
        </li>
      </ol>
      {rascunho.items.length > 0 && (
        <ul className="lv-seu-frete-itens">
          {rascunho.items.map((i) => (
            <li key={i.slug}>
              {i.quantity}×{' '}
              {i.slug === 'outro' ? i.description || 'Outro item' : nomeDoItem(i.slug)}
            </li>
          ))}
        </ul>
      )}
      {categoria && (
        <p className="lv-seu-frete-linha">
          <span>Veículo</span>
          <strong>
            {categoria.name}
            {rascunho.helper ? ' + ajudante' : ''}
          </strong>
        </p>
      )}
      {preco && (
        <p className="lv-seu-frete-total">
          <span>Total</span>
          <strong>{formatarCentavos(preco.totalCents)}</strong>
        </p>
      )}
    </aside>
  )
}

/**
 * Moldura das etapas do pedido: barra de progresso, a etapa em si e o resumo ao lado. Quem abre uma
 * etapa à frente do que já preencheu volta para a primeira que falta.
 */
export default function Moldura({
  etapa,
  titulo,
  subtitulo,
  children,
}: {
  etapa: number
  titulo: string
  subtitulo?: string
  children: ReactNode
}) {
  const { rascunho, fotos } = usePedido()
  const liberada = ultimaEtapaLiberada(rascunho, fotos)

  if (etapa > liberada) {
    return <Navigate to={ETAPAS[liberada].caminho} replace />
  }

  return (
    <LayoutPublico>
      <div className="lv-pedido">
        <nav className="lv-progresso" aria-label="Etapas do pedido">
          <ol>
            {ETAPAS.map((e, i) => {
              const estado = i < etapa ? 'feita' : i === etapa ? 'atual' : 'futura'
              return (
                <li key={e.caminho} className={`lv-progresso-${estado}`}>
                  {i < etapa && i <= liberada ? (
                    <Link to={e.caminho} viewTransition>
                      <span className="lv-progresso-num">{i + 1}</span>
                      <span className="lv-progresso-rotulo">{e.rotulo}</span>
                    </Link>
                  ) : (
                    <span aria-current={i === etapa ? 'step' : undefined}>
                      <span className="lv-progresso-num">{i + 1}</span>
                      <span className="lv-progresso-rotulo">{e.rotulo}</span>
                    </span>
                  )}
                </li>
              )
            })}
          </ol>
        </nav>
        <div className="lv-pedido-grade">
          <section className="lv-etapa" key={etapa} aria-labelledby="titulo-etapa">
            <h1 id="titulo-etapa">{titulo}</h1>
            {subtitulo && <p className="lv-etapa-sub">{subtitulo}</p>}
            {children}
          </section>
          <SeuFrete />
        </div>
      </div>
    </LayoutPublico>
  )
}
