import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { pedidos } from '../../api'
import { formatarCentavos } from '../../formatos'
import { useRevelar } from '../../components/publico/useRevelar'
import type { PriceExample } from '../../types'
import LayoutPublico from '../LayoutPublico'

const REQUISITOS = [
  {
    titulo: '21 anos ou mais',
    texto: 'E morar ou rodar em São Paulo - SP, a primeira cidade atendida.',
  },
  {
    titulo: 'CNH com EAR',
    texto:
      'A observação "exerce atividade remunerada" é exigida para frete. Categoria B para carro, utilitário e van; C para caminhão.',
  },
  { titulo: 'Veículo de até 15 anos', texto: 'No seu nome ou com autorização, com o CRLV em dia.' },
  { titulo: 'Pix no seu CPF', texto: 'O repasse cai na chave Pix do próprio titular do cadastro.' },
] as const

const ETAPAS = [
  'Crie a conta (ou use a que já tem)',
  'Dados pessoais',
  'CNH e fotos da carteira',
  'Veículo, placa e CRLV',
  'Chave Pix para receber',
  'Revise e envie para análise',
] as const

function Revelar({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const ref = useRevelar<HTMLDivElement>()
  return (
    <div ref={ref} className={`lv-revelar ${className}`}>
      {children}
    </div>
  )
}

/** Página "Seja motorista": o que ganha, o que precisa e como é o cadastro. */
export default function Landing() {
  const [exemplo, setExemplo] = useState<PriceExample | null>(null)

  useEffect(() => {
    pedidos
      .exemplos()
      .then((e) => setExemplo(e.driver))
      .catch(() => setExemplo(null))
  }, [])

  return (
    <LayoutPublico>
      <section className="lv-hero lv-hero--motorista">
        <div className="lv-hero-texto">
          <span className="lv-selo lv-selo--verde">Seja motorista Levaí</span>
          <h1>
            Seu veículo parado <span className="lv-destaque">vira renda.</span>
          </h1>
          <p>
            Fique online quando quiser e receba fretes perto de você. Antes de aceitar, você vê a
            distância, a carga e quanto vai receber, já descontada a taxa.
          </p>
          <div className="lv-hero-acoes">
            <Link to="/motoristas/cadastro" className="lv-botao lv-botao--grande" viewTransition>
              Começar meu cadastro
            </Link>
            <a href="#requisitos" className="lv-botao lv-botao--contorno lv-botao--grande">
              Ver requisitos
            </a>
          </div>
        </div>
        <div className="lv-hero-arte lv-hero-arte--foto">
          <img
            className="lv-foto"
            src="/fotos/motorista-carregando.webp"
            alt="Entregador arrumando caixas no baú de uma van"
            width={1200}
            height={800}
            fetchPriority="high"
          />
          {exemplo?.price && (
            <div className="lv-flutuante lv-flutuante--ganho">
              <small>
                {exemplo.description} · {exemplo.distanceKm} km
              </small>
              <strong>Você recebe {formatarCentavos(exemplo.price.driverNetCents)}</strong>
            </div>
          )}
        </div>
      </section>

      <section className="lv-secao" id="requisitos" aria-labelledby="titulo-requisitos">
        <h2 id="titulo-requisitos" className="lv-titulo-secao">
          O que você precisa
        </h2>
        <p className="lv-subtitulo-secao">
          A operação confere cada cadastro antes de liberar os fretes. É o que dá segurança para
          quem pede e para quem leva.
        </p>
        <Revelar className="lv-requisitos">
          {REQUISITOS.map((r) => (
            <article key={r.titulo} className="lv-requisito">
              <strong>{r.titulo}</strong>
              <span>{r.texto}</span>
            </article>
          ))}
        </Revelar>
      </section>

      <section className="lv-secao lv-secao--suave" aria-labelledby="titulo-etapas-motorista">
        <h2 id="titulo-etapas-motorista" className="lv-titulo-secao">
          Cadastro em 6 etapas
        </h2>
        <p className="lv-subtitulo-secao">
          Leva uns 10 minutos. Dá para parar e continuar depois: o que já foi salvo fica guardado.
        </p>
        <Revelar>
          <ol className="lv-linha-etapas">
            {ETAPAS.map((e, i) => (
              <li key={e}>
                <span>{i + 1}</span>
                {e}
              </li>
            ))}
          </ol>
        </Revelar>
        <div className="lv-centro">
          <Link to="/motoristas/cadastro" className="lv-botao lv-botao--grande" viewTransition>
            Começar agora
          </Link>
        </div>
      </section>

      <section className="lv-secao" aria-labelledby="titulo-ganhos">
        <h2 id="titulo-ganhos" className="lv-titulo-secao">
          Quanto fica com você
        </h2>
        <Revelar className="lv-ganhos">
          <p>
            O Levaí fica com uma taxa sobre cada frete, e o resto é seu. O valor aparece fechado
            antes de você aceitar, e o repasse sai pelo Pix depois da entrega confirmada com o
            código do cliente.
          </p>
          {exemplo?.price && (
            <dl className="lv-ganho-exemplo">
              <div>
                <dt>Frete de exemplo</dt>
                <dd>
                  {exemplo.description}, {exemplo.distanceKm} km
                </dd>
              </div>
              <div>
                <dt>O cliente paga</dt>
                <dd>{formatarCentavos(exemplo.price.totalCents)}</dd>
              </div>
              <div>
                <dt>Taxa do Levaí</dt>
                <dd>{formatarCentavos(exemplo.price.platformFeeCents)}</dd>
              </div>
              <div className="lv-ganho-total">
                <dt>Você recebe</dt>
                <dd>{formatarCentavos(exemplo.price.driverNetCents)}</dd>
              </div>
            </dl>
          )}
        </Revelar>
      </section>
    </LayoutPublico>
  )
}
