import { formatarCentavos } from '../../formatos'
import type { FreightNaOperacao } from '../../types'
import { CATEGORIA, SITUACAO_DO_FRETE, SITUACAO_DO_PAGAMENTO, quando } from './rotulos'

/** Tabela de fretes do painel (visão geral e página de fretes). */
export default function TabelaDeFretes({ fretes }: { fretes: FreightNaOperacao[] | null }) {
  if (!fretes) {
    return <div className="lv-painel-esqueleto" aria-hidden="true" />
  }
  if (fretes.length === 0) {
    return <p className="lv-painel-vazio">Nenhum frete por aqui.</p>
  }
  return (
    <div className="lv-painel-tabela-rolagem">
      <table className="lv-painel-tabela">
        <thead>
          <tr>
            <th scope="col">Quando</th>
            <th scope="col">Cliente</th>
            <th scope="col">Trajeto</th>
            <th scope="col">Veículo</th>
            <th scope="col" className="lv-num">
              Valor
            </th>
            <th scope="col">Pagamento</th>
            <th scope="col">Situação</th>
          </tr>
        </thead>
        <tbody>
          {fretes.map((f) => (
            <tr key={f.id}>
              <td>{quando(f.createdAt)}</td>
              <td>{f.customer}</td>
              <td>
                {f.pickup} <span className="lv-painel-seta">→</span> {f.dropoff}
                <small> · {(f.distanceMeters / 1000).toLocaleString('pt-BR')} km</small>
              </td>
              <td>
                {CATEGORIA[f.categorySlug] ?? f.categorySlug}
                {f.helper ? ' + ajudante' : ''}
              </td>
              <td className="lv-num">{formatarCentavos(f.totalCents)}</td>
              <td>
                {f.payment
                  ? `${f.payment.method === 'pix' ? 'Pix' : 'Cartão'} · ${SITUACAO_DO_PAGAMENTO[f.payment.status] ?? f.payment.status}`
                  : '—'}
              </td>
              <td>
                <span className={`lv-painel-tag lv-painel-tag--${f.status}`}>
                  {SITUACAO_DO_FRETE[f.status] ?? f.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
