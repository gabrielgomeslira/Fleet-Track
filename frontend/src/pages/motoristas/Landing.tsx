import { Link } from 'react-router-dom'
import { useRevelar } from '../../components/publico/useRevelar'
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
  return (
    <LayoutPublico>
      <section className="lv-hero lv-hero--motorista">
        <div className="lv-hero-texto">
          <span className="lv-selo lv-selo--verde">Seja motorista Levaí</span>
          <h1>
            Seu veículo parado <span className="lv-destaque">vira renda.</span>
          </h1>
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
        </div>
      </section>

      <section className="lv-secao" id="requisitos" aria-labelledby="titulo-requisitos">
        <h2 id="titulo-requisitos" className="lv-titulo-secao">
          O que você precisa
        </h2>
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
          Como você recebe
        </h2>
        <Revelar className="lv-ganhos">
          <ul className="lv-ganho-pontos">
            <li>
              <strong>Valor fechado antes de aceitar</strong>
              <span>Você vê a distância, a carga e o quanto recebe, já sem a taxa.</span>
            </li>
            <li>
              <strong>Taxa clara</strong>
              <span>A parte do Levaí aparece separada em cada frete, sem surpresa.</span>
            </li>
            <li>
              <strong>Pix depois da entrega</strong>
              <span>O repasse sai quando o cliente confirma com o código de entrega.</span>
            </li>
          </ul>
        </Revelar>
      </section>
    </LayoutPublico>
  )
}
