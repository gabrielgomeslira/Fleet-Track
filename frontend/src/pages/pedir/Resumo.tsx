import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ApiError } from '../../api'
import { formatarCentavos } from '../../formatos'
import { usePedido } from '../../pedido/rascunho'
import { useCatalogo } from '../../pedido/useCatalogo'
import { useValidade } from '../../pedido/useValidade'
import { temPapel, useAuth } from '../../sessao'
import type { Address } from '../../types'
import Moldura from './Moldura'

const TIPO_DE_LOCAL = { casa: 'Casa', predio: 'Prédio', loja: 'Loja', galpao: 'Galpão' } as const

function Endereco({ titulo, a }: { titulo: string; a: Address }) {
  return (
    <div className="lv-resumo-endereco">
      <small>{titulo}</small>
      <strong>
        {a.street}, {a.number}
        {a.complement ? ` · ${a.complement}` : ''}
      </strong>
      <span>
        {[a.district, `${a.city} - ${a.state}`].filter(Boolean).join(' · ')} ·{' '}
        {TIPO_DE_LOCAL[a.placeType]}
        {a.placeType === 'predio' &&
          ` · ${a.floor}º andar${a.hasElevator ? ', com elevador' : ', sem elevador'}`}
      </span>
    </div>
  )
}

export default function Resumo() {
  const { rascunho } = usePedido()
  const { usuario } = useAuth()
  const { catalogo } = useCatalogo()
  const { texto, vencida, recalcular } = useValidade()
  const navegar = useNavigate()
  const [recalculando, setRecalculando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const resultado = rascunho.quote?.result
  const preco = resultado?.price
  const categoria = catalogo?.categories.find((c) => c.slug === rascunho.category)
  const nomeDoItem = (slug: string) => catalogo?.items.find((i) => i.slug === slug)?.name ?? slug

  async function aoRecalcular() {
    setRecalculando(true)
    setErro(null)
    try {
      await recalcular()
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível recalcular agora.')
    } finally {
      setRecalculando(false)
    }
  }

  function continuar() {
    const pronto = temPapel(usuario, 'cliente') && usuario?.phoneVerified
    navegar(pronto ? '/pedir/pagamento' : '/pedir/conta', { viewTransition: true })
  }

  return (
    <Moldura
      etapa={3}
      titulo="Confira o pedido"
      subtitulo="Tudo certo? O preço fica fechado enquanto a cotação vale."
    >
      <div className="lv-resumo">
        <Endereco titulo="Coleta" a={rascunho.pickup} />
        <Endereco titulo="Entrega" a={rascunho.dropoff} />
        <div className="lv-resumo-bloco">
          <small>Carga</small>
          <ul>
            {rascunho.items.map((i) => (
              <li key={i.slug}>
                {i.quantity}× {i.slug === 'outro' ? i.description : nomeDoItem(i.slug)}
              </li>
            ))}
          </ul>
          {rascunho.fragile && <span className="lv-tag">Frágil</span>}
        </div>
        <div className="lv-resumo-bloco">
          <small>Veículo</small>
          <strong>
            {categoria?.name ?? rascunho.category}
            {rascunho.helper ? ' + ajudante' : ''}
          </strong>
        </div>
      </div>

      {preco && (
        <table className="lv-conta-preco">
          <caption>Como o preço é formado</caption>
          <tbody>
            <tr>
              <th scope="row">Saída do veículo</th>
              <td>{formatarCentavos(preco.baseCents)}</td>
            </tr>
            <tr>
              <th scope="row">Distância ({resultado?.distanceKm.toLocaleString('pt-BR')} km)</th>
              <td>{formatarCentavos(preco.distanceCents)}</td>
            </tr>
            {preco.surgedCents !== preco.subtotalCents && (
              <tr>
                <th scope="row">
                  Demanda alta ({(preco.surgeTenths / 10).toLocaleString('pt-BR')}x)
                </th>
                <td>{formatarCentavos(preco.surgedCents - preco.subtotalCents)}</td>
              </tr>
            )}
            {preco.helperCents > 0 && (
              <tr>
                <th scope="row">Ajudante</th>
                <td>{formatarCentavos(preco.helperCents)}</td>
              </tr>
            )}
            {preco.floorsCents > 0 && (
              <tr>
                <th scope="row">
                  Escadas ({resultado?.floorsWithoutElevator} andar(es) sem elevador)
                </th>
                <td>{formatarCentavos(preco.floorsCents)}</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td>{formatarCentavos(preco.totalCents)}</td>
            </tr>
          </tfoot>
        </table>
      )}
      <p className={`lv-validade${vencida ? ' lv-validade--vencida' : ''}`} aria-live="polite">
        {vencida
          ? 'A cotação venceu. Recalcule para ver o preço de agora.'
          : `Preço válido por ${texto}.`}
      </p>
      {erro && (
        <p className="lv-erro" role="alert">
          {erro}
        </p>
      )}

      <div className="lv-etapa-acoes">
        <button
          type="button"
          className="lv-botao lv-botao--contorno"
          onClick={() => navegar('/pedir/veiculo', { viewTransition: true })}
        >
          Voltar
        </button>
        {vencida ? (
          <button
            type="button"
            className="lv-botao lv-botao--grande"
            onClick={aoRecalcular}
            disabled={recalculando}
          >
            {recalculando ? 'Recalculando...' : 'Recalcular o preço'}
          </button>
        ) : (
          <button type="button" className="lv-botao lv-botao--grande" onClick={continuar}>
            Continuar
          </button>
        )}
      </div>
    </Moldura>
  )
}
