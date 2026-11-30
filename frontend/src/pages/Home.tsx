import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { marketplace } from '../api'
import { formatarCentavos } from '../formatos'
import type { Catalog } from '../types'
import { CenaEntrega, CenaMotorista, IconePasso } from '../components/ilustracoes/Cenas'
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

/** Página inicial da frente de loja do Levaí, no tema claro, com dados reais do catálogo. */
export default function Home() {
  const [catalogo, setCatalogo] = useState<Catalog | null>(null)
  const [erro, setErro] = useState(false)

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
    <LayoutPublico>
      <section className="lv-hero">
        <div className="lv-hero-texto">
          <span className="lv-selo">Frete na hora · preço antes de pagar</span>
          <h1>
            Leva aí: seu frete na hora, <span className="lv-destaque">com o veículo certo.</span>
          </h1>
          <p>
            De uma caixa a uma geladeira. Você diz o que vai levar e para onde, vê o preço fechado e
            o motorista livre mais próximo vai até você.
          </p>
          <div className="lv-hero-acoes">
            <Link to="/cadastro?papel=cliente" className="lv-botao lv-botao--grande">
              Pedir um frete
            </Link>
            <Link
              to="/cadastro?papel=motorista"
              className="lv-botao lv-botao--contorno lv-botao--grande"
            >
              Quero dirigir
            </Link>
          </div>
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
        <article className="lv-publico-cartao lv-publico-cartao--azul">
          <h2>Para você</h2>
          <p>Comprou um sofá, vai mudar de quarto ou precisa buscar algo grande? Peça agora.</p>
          <Link to="/cadastro?papel=cliente">Pedir um frete →</Link>
        </article>
        <article className="lv-publico-cartao lv-publico-cartao--laranja">
          <h2>Para lojas</h2>
          <p>Entregue no mesmo dia o que vende, sem manter frota própria.</p>
          <Link to="/cadastro?papel=cliente">Começar a enviar →</Link>
        </article>
        <article className="lv-publico-cartao lv-publico-cartao--verde">
          <h2>Para motoristas</h2>
          <p>Tem carro, utilitário, van ou caminhão? Faça fretes perto de você, quando quiser.</p>
          <Link to="/cadastro?papel=motorista">Cadastrar meu veículo →</Link>
        </article>
      </section>

      <section className="lv-secao" id="como-funciona" aria-labelledby="titulo-como">
        <h2 id="titulo-como" className="lv-titulo-secao">
          Como funciona
        </h2>
        <p className="lv-subtitulo-secao">Quatro passos, do pedido à entrega.</p>
        <ol className="lv-passos">
          {PASSOS.map((p, i) => (
            <li key={p.titulo}>
              <IconePasso passo={(i + 1) as 1 | 2 | 3 | 4} />
              <strong>{p.titulo}</strong>
              <span>{p.texto}</span>
            </li>
          ))}
        </ol>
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
            to="/cadastro?papel=motorista"
            className="lv-botao lv-botao--claro lv-botao--grande"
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
