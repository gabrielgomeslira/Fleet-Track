import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { marketplace, pedidos } from '../api'
import { formatarCentavos } from '../formatos'
import type { Catalog, PriceExample, PriceExamples } from '../types'
import { CenaEntrega, CenaMotorista, IconePasso } from '../components/ilustracoes/Cenas'
import { useRevelar } from '../components/publico/useRevelar'
import { enderecoVazio, usePedido } from '../pedido/rascunho'
import Veiculo from '../components/ilustracoes/Veiculo'
import type { TipoVeiculo } from '../components/ilustracoes/Veiculo'
import LayoutPublico from './LayoutPublico'

const USO_DO_VEICULO: Record<string, string> = {
  carro: 'Caixas, compras e encomendas pequenas',
  utilitario: 'Eletrodomésticos e cargas de loja',
  van: 'Geladeira, sofá e mudança de quarto',
  caminhao_3_4: 'Mudança pequena e carga pesada',
}

const PASSOS = [
  {
    titulo: 'Diga de onde e para onde',
    texto: 'CEP ou rua, e você confirma o ponto exato no mapa.',
  },
  {
    titulo: 'Escolha o que vai levar',
    texto: 'O Levaí indica o veículo certo e se precisa de ajudante.',
  },
  { titulo: 'Veja o preço fechado', texto: 'O valor fica só reservado e é cobrado na entrega.' },
  {
    titulo: 'Acompanhe até a entrega',
    texto: 'O motorista mais próximo aceita e você vê tudo no mapa.',
  },
] as const

const DUVIDAS = [
  {
    pergunta: 'Quando o frete é cobrado?',
    resposta:
      'Na hora do pedido o valor só fica reservado no cartão. A cobrança acontece quando a entrega é confirmada com o código que você passa ao motorista. No Pix, se ninguém aceitar, o valor volta sozinho.',
  },
  {
    pergunta: 'E se eu precisar cancelar?',
    resposta:
      'Até 2 minutos depois do aceite, é grátis. Depois disso, o motorista que já se deslocou recebe uma taxa de deslocamento.',
  },
  {
    pergunta: 'Preciso mandar foto da carga?',
    resposta:
      'Só se o item não estiver no catálogo. Para os itens comuns, o Levaí já sabe o tamanho e o peso. Na coleta, quem tira a foto é o motorista.',
  },
  {
    pergunta: 'O que não pode ser levado?',
    resposta:
      'Botijão de gás, combustível e produtos inflamáveis, animais, dinheiro e objetos de valor, armas e qualquer item ilícito. Pessoas também não: o Levaí leva só carga.',
  },
] as const

const TENTATIVAS_DO_CATALOGO = 4

const NOME_DA_CATEGORIA: Record<string, string> = {
  carro: 'Carro',
  utilitario: 'Utilitário',
  van: 'Van',
  caminhao_3_4: 'Caminhão 3/4',
}

/** Seção que aparece com um leve deslizar quando entra na tela. */
function Revelar({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRevelar<HTMLDivElement>()
  return (
    <div ref={ref} className={`lv-revelar ${className}`}>
      {children}
    </div>
  )
}

/** Linha "Exemplo" dos cartões: calculada pela API com as tarifas atuais, nunca escrita à mão. */
function Exemplo({ e, motorista = false }: { e: PriceExample | undefined; motorista?: boolean }) {
  if (!e?.price) return <p className="lv-exemplo lv-exemplo--vazio">Calculando um exemplo...</p>
  return (
    <p className="lv-exemplo">
      <small>
        Exemplo: {e.description}, {e.distanceKm} km de {NOME_DA_CATEGORIA[e.category] ?? e.category}
      </small>
      <strong>
        {motorista
          ? `você recebe ${formatarCentavos(e.price.driverNetCents)}`
          : formatarCentavos(e.price.totalCents)}
      </strong>
    </p>
  )
}

/** Calculadora do topo: começa o pedido sem conta, levando o que foi digitado para os endereços. */
function Calculadora() {
  const { alterar } = usePedido()
  const navegar = useNavigate()
  const [de, setDe] = useState('')
  const [para, setPara] = useState('')

  function aoEnviar(evento: FormEvent) {
    evento.preventDefault()
    alterar({
      busca: { pickup: de.trim(), dropoff: para.trim() },
      pickup: enderecoVazio(),
      dropoff: enderecoVazio(),
      quote: null,
    })
    navegar('/pedir/enderecos', { viewTransition: true })
  }

  return (
    <form className="lv-calculadora" onSubmit={aoEnviar} aria-label="Calcular frete">
      <label htmlFor="calc-de">
        <span className="lv-calc-ponto lv-calc-ponto--coleta" aria-hidden="true" />
        <span className="lv-oculto">De onde</span>
        <input
          id="calc-de"
          placeholder="De onde?"
          value={de}
          onChange={(e) => setDe(e.target.value)}
        />
      </label>
      <label htmlFor="calc-para">
        <span className="lv-calc-ponto lv-calc-ponto--entrega" aria-hidden="true" />
        <span className="lv-oculto">Para onde</span>
        <input
          id="calc-para"
          placeholder="Para onde?"
          value={para}
          onChange={(e) => setPara(e.target.value)}
        />
      </label>
      <button type="submit" className="lv-botao lv-botao--grande">
        Ver preço
      </button>
      <small className="lv-calc-dica">
        Use o CEP ou o nome da rua. A conta só é pedida no fim.
      </small>
    </form>
  )
}

/** Página inicial da frente de loja do Levaí, no tema claro, com dados reais do catálogo. */
export default function Home() {
  const [catalogo, setCatalogo] = useState<Catalog | null>(null)
  const [erro, setErro] = useState(false)
  const [exemplos, setExemplos] = useState<PriceExamples | null>(null)

  useEffect(() => {
    pedidos
      .exemplos()
      .then(setExemplos)
      .catch(() => setExemplos(null))
  }, [])

  // Tenta de novo algumas vezes antes de desistir: a API pode estar subindo quando a página abre.
  useEffect(() => {
    let cancelado = false
    let espera: ReturnType<typeof setTimeout> | undefined
    const carregar = (tentativa: number) => {
      marketplace
        .catalog()
        .then((c) => {
          if (!cancelado) setCatalogo(c)
        })
        .catch(() => {
          if (cancelado) return
          if (tentativa < TENTATIVAS_DO_CATALOGO) {
            espera = setTimeout(() => carregar(tentativa + 1), 3000)
          } else {
            setErro(true)
          }
        })
    }
    carregar(1)
    return () => {
      cancelado = true
      clearTimeout(espera)
    }
  }, [])

  const itensComuns = catalogo?.items.filter((i) => !i.isCustom) ?? []

  return (
    <LayoutPublico ctaMovel>
      <section className="lv-hero">
        <div className="lv-hero-texto">
          <span className="lv-selo">Frete na hora · preço antes de pagar</span>
          <h1>
            Leva aí: seu frete na hora, <span className="lv-destaque">com o veículo certo.</span>
          </h1>
          <p>
            De uma caixa a uma geladeira. Diga de onde e para onde, escolha o que vai levar e veja o
            preço fechado antes de criar conta.
          </p>
          <Calculadora />
          <ul className="lv-garantias">
            <li>Preço fechado</li>
            <li>Pague só na entrega</li>
            <li>Acompanhe no mapa</li>
          </ul>
        </div>
        <div className="lv-hero-arte">
          <CenaEntrega />
          <div className="lv-flutuante lv-flutuante--motorista" aria-hidden="true">
            <span className="lv-ponto" />
            <div>
              <strong>Motorista a caminho</strong>
              <small>chega em 6 min</small>
            </div>
          </div>
          <div className="lv-flutuante lv-flutuante--preco" aria-hidden="true">
            <small>Geladeira · Van</small>
            <strong>Preço fechado</strong>
          </div>
        </div>
      </section>

      <section className="lv-publicos" aria-label="Para quem é o Levaí">
        <Revelar className="lv-publicos-grade">
          <article className="lv-publico-cartao lv-publico-cartao--azul">
            <div className="lv-publico-arte">
              <img
                className="lv-foto"
                src="/fotos/pessoa-mudanca.webp"
                alt="Mulher carregando uma caixa de mudança na sala"
                width={1200}
                height={800}
                loading="lazy"
                decoding="async"
              />
            </div>
            <h2>Para você</h2>
            <p>Comprou um sofá, vai mudar de quarto ou precisa buscar algo grande?</p>
            <ul>
              <li>Preço fechado antes de criar conta</li>
              <li>Ajudante e escada já entram no cálculo</li>
              <li>Cartão só é cobrado na entrega</li>
            </ul>
            <Exemplo e={exemplos?.customer} />
            <Link to="/pedir/enderecos" viewTransition>
              Pedir um frete →
            </Link>
          </article>
          <article className="lv-publico-cartao lv-publico-cartao--laranja">
            <div className="lv-publico-arte">
              <img
                className="lv-foto"
                src="/fotos/loja-pacotes.webp"
                alt="Lojista conferindo um pacote no celular, com caixas prontas para envio"
                width={1200}
                height={800}
                loading="lazy"
                decoding="async"
              />
            </div>
            <h2>Para lojas</h2>
            <p>Entregue no mesmo dia o que vende, sem manter frota própria.</p>
            <ul>
              <li>Conta com CNPJ e nome da loja</li>
              <li>Vários volumes no mesmo frete</li>
              <li>Código de entrega confirma quem recebeu</li>
            </ul>
            <Exemplo e={exemplos?.store} />
            <Link to="/cadastro?papel=cliente&tipo=loja" viewTransition>
              Criar conta da loja →
            </Link>
          </article>
          <article className="lv-publico-cartao lv-publico-cartao--verde">
            <div className="lv-publico-arte">
              <img
                className="lv-foto"
                src="/fotos/motorista-van.webp"
                alt="Motorista sorridente ao volante de uma van branca"
                width={1200}
                height={800}
                loading="lazy"
                decoding="async"
              />
            </div>
            <h2>Para motoristas</h2>
            <p>Tem carro, utilitário, van ou caminhão? Faça fretes perto de você, quando quiser.</p>
            <ul>
              <li>Vê distância, carga e ganho antes de aceitar</li>
              <li>Repasse por Pix depois da entrega</li>
              <li>Cadastro conferido pela operação</li>
            </ul>
            <Exemplo e={exemplos?.driver} motorista />
            <Link to="/motoristas" viewTransition>
              Ver como funciona →
            </Link>
          </article>
        </Revelar>
      </section>

      <section className="lv-secao" id="como-funciona" aria-labelledby="titulo-como">
        <h2 id="titulo-como" className="lv-titulo-secao">
          Como funciona
        </h2>
        <p className="lv-subtitulo-secao">Quatro passos, do pedido à entrega.</p>
        <Revelar>
          <ol className="lv-passos">
            {PASSOS.map((p, i) => (
              <li key={p.titulo}>
                <IconePasso passo={(i + 1) as 1 | 2 | 3 | 4} />
                <strong>{p.titulo}</strong>
                <span>{p.texto}</span>
              </li>
            ))}
          </ol>
        </Revelar>
      </section>

      <section className="lv-secao lv-secao--suave" id="veiculos" aria-labelledby="titulo-veiculos">
        <h2 id="titulo-veiculos" className="lv-titulo-secao">
          O veículo certo para cada frete
        </h2>
        <p className="lv-subtitulo-secao">
          Você não precisa adivinhar: pelo que vai levar, o Levaí já sugere o menor veículo que
          serve.
        </p>
        {erro && <p className="lv-aviso">Não foi possível carregar os veículos agora.</p>}
        {!catalogo && !erro && <p className="lv-aviso">Carregando veículos...</p>}
        {catalogo && (
          <ul className="lv-veiculos">
            {catalogo.categories.map((c) => (
              <li key={c.slug} className="lv-veiculo">
                <div className="lv-veiculo-arte">
                  <Veiculo tipo={c.slug as TipoVeiculo} />
                </div>
                <strong>{c.name}</strong>
                <span>{USO_DO_VEICULO[c.slug] ?? ''}</span>
                <span className="lv-veiculo-dados">
                  até {c.maxWeightKg.toLocaleString('pt-BR')} kg · itens de até{' '}
                  {(c.maxItemLengthCm / 100).toLocaleString('pt-BR')} m
                </span>
                <span className="lv-preco">
                  a partir de {formatarCentavos(c.baseFareCents)}
                  <small>+ {formatarCentavos(c.perKmCents)} por km</small>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {itensComuns.length > 0 && (
        <section className="lv-secao" aria-labelledby="titulo-itens">
          <h2 id="titulo-itens" className="lv-titulo-secao">
            O que dá para levar
          </h2>
          <p className="lv-subtitulo-secao">
            Escolha no catálogo e pronto. Não achou? Use "outro" e informe as medidas.
          </p>
          <ul className="lv-itens">
            {itensComuns.map((item) => (
              <li key={item.slug}>
                {item.name}
                {item.requiresHelper && <em>com ajudante</em>}
                {item.mustStayUpright && <em>vai em pé</em>}
                {item.fragile && <em>frágil</em>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="lv-faixa-motorista" id="motoristas" aria-labelledby="titulo-motoristas">
        <div className="lv-faixa-texto">
          <h2 id="titulo-motoristas">Seu veículo pode render mais</h2>
          <p>
            Fique online quando quiser e receba fretes perto de você. Antes de aceitar, você já vê a
            distância, o trajeto e quanto vai receber.
          </p>
          <Link
            to="/motoristas"
            className="lv-botao lv-botao--claro lv-botao--grande"
            viewTransition
          >
            Quero ser motorista
          </Link>
        </div>
        <div className="lv-faixa-arte">
          <CenaMotorista />
        </div>
      </section>

      <section className="lv-secao" id="duvidas" aria-labelledby="titulo-duvidas">
        <h2 id="titulo-duvidas" className="lv-titulo-secao">
          Dúvidas frequentes
        </h2>
        <div className="lv-duvidas">
          {DUVIDAS.map((d) => (
            <details key={d.pergunta}>
              <summary>{d.pergunta}</summary>
              <p>{d.resposta}</p>
            </details>
          ))}
        </div>
      </section>
    </LayoutPublico>
  )
}
