import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { marketplace } from '../api'
import type { VehicleCategory } from '../types'
import { formatarCentavos } from '../formatos'
import LayoutPublico from './LayoutPublico'

/**
 * Página inicial da frente de loja. Nesta fase mostra a proposta, como funciona e as categorias de
 * veículo com limites e tarifas reais do catálogo. A cotação passo a passo chega na fase 1.
 */
export default function Home() {
  const [categorias, setCategorias] = useState<VehicleCategory[] | null>(null)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    marketplace
      .catalog()
      .then((c) => setCategorias(c.categories))
      .catch(() => setErro(true))
  }, [])

  return (
    <LayoutPublico>
      <section className="lv-hero">
        <h1>Frete na hora, com o veículo certo.</h1>
        <p className="lv-hero-texto">
          Diga o que vai levar e para onde. O Levaí calcula o preço antes de você pagar e chama o
          motorista livre mais próximo.
        </p>
        <div className="lv-hero-acoes">
          <Link to="/cadastro?papel=cliente" className="lv-botao lv-botao--grande">
            Pedir um frete
          </Link>
          <Link
            to="/cadastro?papel=motorista"
            className="lv-botao lv-botao--secundario lv-botao--grande"
          >
            Quero dirigir com o Levaí
          </Link>
        </div>
      </section>

      <section className="lv-secao" aria-labelledby="como-funciona">
        <h2 id="como-funciona">Como funciona</h2>
        <ol className="lv-passos">
          <li>
            <strong>Endereços</strong>
            <span>CEP ou rua, e você confirma o ponto exato no mapa.</span>
          </li>
          <li>
            <strong>O que vai levar</strong>
            <span>Escolha os itens; o Levaí indica o veículo e se precisa de ajudante.</span>
          </li>
          <li>
            <strong>Preço fechado</strong>
            <span>O valor fica só reservado e é cobrado na entrega.</span>
          </li>
          <li>
            <strong>Motorista mais próximo</strong>
            <span>Você acompanha a busca e o veículo no mapa até a entrega.</span>
          </li>
        </ol>
      </section>

      <section className="lv-secao" aria-labelledby="veiculos">
        <h2 id="veiculos">Veículos</h2>
        {erro && <p className="lv-aviso">Não foi possível carregar os veículos agora.</p>}
        {!categorias && !erro && <p className="lv-aviso">Carregando...</p>}
        {categorias && (
          <ul className="lv-categorias">
            {categorias.map((c) => (
              <li key={c.slug} className="lv-cartao">
                <strong>{c.name}</strong>
                <span>
                  até {c.maxWeightKg.toLocaleString('pt-BR')} kg · itens de até{' '}
                  {(c.maxItemLengthCm / 100).toLocaleString('pt-BR')} m
                </span>
                <span className="lv-preco">
                  a partir de {formatarCentavos(c.baseFareCents)} + {formatarCentavos(c.perKmCents)}
                  /km
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </LayoutPublico>
  )
}
