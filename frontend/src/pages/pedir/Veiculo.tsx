import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ApiError, pedidos } from '../../api'
import { formatarCentavos } from '../../formatos'
import { usePedido } from '../../pedido/rascunho'
import { useCatalogo } from '../../pedido/useCatalogo'
import VeiculoArte from '../../components/ilustracoes/Veiculo'
import type { TipoVeiculo } from '../../components/ilustracoes/Veiculo'
import Moldura from './Moldura'

export default function Veiculo() {
  const { rascunho, alterar } = usePedido()
  const { catalogo } = useCatalogo()
  const navegar = useNavigate()
  const [cotando, setCotando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const rascunhoRef = useRef(rascunho)
  rascunhoRef.current = rascunho

  const cotar = useCallback(
    async (categoria: string | null, ajudante: boolean) => {
      setCotando(true)
      setErro(null)
      try {
        const r = rascunhoRef.current
        const cotacao = await pedidos.cotar({
          pickup: r.pickup,
          dropoff: r.dropoff,
          items: r.items,
          category: categoria,
          helper: ajudante,
          fragile: r.fragile,
          declaredValueCents: r.declaredValueCents,
        })
        alterar({
          quote: cotacao,
          category: cotacao.result.accepted ? cotacao.result.categorySlug : null,
          helper: cotacao.result.helper,
        })
      } catch (e) {
        setErro(e instanceof ApiError ? e.message : 'Não foi possível calcular o preço agora.')
      } finally {
        setCotando(false)
      }
    },
    [alterar],
  )

  // Sem cotação (ou depois de mudar endereço ou carga), calcula com o menor veículo que serve.
  useEffect(() => {
    if (!rascunhoRef.current.quote) void cotar(null, rascunhoRef.current.helper)
  }, [cotar])

  const resultado = rascunho.quote?.result
  const ordem = catalogo?.categories.map((c) => c.slug) ?? []
  const minimo = resultado?.minCategorySlug ? ordem.indexOf(resultado.minCategorySlug) : -1
  const preco = resultado?.accepted ? resultado.price : null

  return (
    <Moldura
      etapa={2}
      titulo="Veículo e preço"
      subtitulo="Pelo peso, volume e tamanho da carga, o Levaí indica o menor veículo que serve. Você pode subir de categoria."
    >
      {erro && (
        <p className="lv-erro" role="alert">
          {erro}
        </p>
      )}
      {resultado && !resultado.accepted && (
        <div className="lv-recusa" role="alert">
          <strong>Esse frete não cabe no Levaí.</strong>
          <span>{resultado.refusalReason}</span>
        </div>
      )}
      {resultado && (
        <p className="lv-carga-resumo">
          {resultado.totalWeightKg.toLocaleString('pt-BR')} kg ·{' '}
          {resultado.totalVolumeLiters.toLocaleString('pt-BR')} L com folga · maior item{' '}
          {(resultado.maxItemLengthCm / 100).toLocaleString('pt-BR')} m ·{' '}
          {resultado.distanceKm.toLocaleString('pt-BR')} km estimados
        </p>
      )}
      <ul className="lv-opcoes-veiculo">
        {catalogo?.categories.map((c, i) => {
          const abaixo = minimo === -1 ? !resultado?.accepted : i < minimo
          const escolhido = rascunho.category === c.slug
          return (
            <li key={c.slug}>
              <button
                type="button"
                className={`lv-opcao-veiculo${escolhido ? ' ativo' : ''}`}
                aria-pressed={escolhido}
                disabled={abaixo || cotando}
                onClick={() => void cotar(c.slug, rascunho.helper)}
              >
                <span className="lv-opcao-veiculo-arte">
                  <VeiculoArte tipo={c.slug as TipoVeiculo} />
                </span>
                <strong>{c.name}</strong>
                <small>
                  até {c.maxWeightKg.toLocaleString('pt-BR')} kg ·{' '}
                  {(c.maxItemLengthCm / 100).toLocaleString('pt-BR')} m
                </small>
                {abaixo ? (
                  <em>Pequeno para essa carga</em>
                ) : i === minimo ? (
                  <em className="lv-indicado">Indicado</em>
                ) : (
                  <em>a partir de {formatarCentavos(c.baseFareCents)}</em>
                )}
              </button>
            </li>
          )
        })}
      </ul>

      {resultado?.accepted && (
        <label className="lv-marcar lv-ajudante">
          <input
            type="checkbox"
            checked={rascunho.helper}
            disabled={resultado.helperRequired || cotando}
            onChange={(e) => void cotar(rascunho.category, e.target.checked)}
          />
          <span>
            Quero ajudante para carregar
            {catalogo && ` (+ ${formatarCentavos(catalogo.pricing.helperCents)})`}
            {resultado.helperRequired && (
              <small>Obrigatório: a carga tem item pesado ou que pede duas pessoas.</small>
            )}
          </span>
        </label>
      )}

      <div className="lv-preco-grande" aria-live="polite">
        {cotando && <span>Calculando...</span>}
        {!cotando && preco && (
          <>
            <span>Preço fechado</span>
            <strong>{formatarCentavos(preco.totalCents)}</strong>
            <small>
              {preco.surgeTenths > 10
                ? `Inclui demanda alta agora (${(preco.surgeTenths / 10).toLocaleString('pt-BR')}x).`
                : 'Sem acréscimo de demanda agora.'}
            </small>
          </>
        )}
      </div>

      <div className="lv-etapa-acoes">
        <button
          type="button"
          className="lv-botao lv-botao--contorno"
          onClick={() => navegar('/pedir/carga', { viewTransition: true })}
        >
          Voltar
        </button>
        <button
          type="button"
          className="lv-botao lv-botao--grande"
          disabled={!preco || cotando}
          onClick={() => navegar('/pedir/resumo', { viewTransition: true })}
        >
          Revisar o pedido
        </button>
      </div>
    </Moldura>
  )
}
