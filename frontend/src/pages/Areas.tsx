import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { marketplace, pedidos } from '../api'
import { formatarCentavos } from '../formatos'
import { temPapel, useAuth } from '../sessao'
import type { DriverOverview, DriverStatus, Freight } from '../types'
import LayoutPublico from './LayoutPublico'

const STATUS_DO_FRETE: Record<Freight['status'], string> = {
  aguardando_pagamento: 'Aguardando o Pix',
  buscando_motorista: 'Procurando motorista',
  sem_motorista: 'Sem motorista',
  cancelado_cliente: 'Cancelado',
}

/** Área do cliente: os fretes pedidos e o atalho para pedir outro. */
export function AreaCliente() {
  const { usuario } = useAuth()
  const [fretes, setFretes] = useState<Freight[] | null>(null)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    pedidos
      .meus()
      .then(setFretes)
      .catch(() => setErro(true))
  }, [])

  return (
    <LayoutPublico>
      <section className="lv-area">
        <div className="lv-area-topo">
          <h1>Olá, {usuario?.name}</h1>
          <Link to="/pedir/enderecos" className="lv-botao" viewTransition>
            Pedir frete
          </Link>
        </div>
        {temPapel(usuario, 'motorista') && (
          <p className="lv-aviso">
            Sua conta também é de motorista. <Link to="/motorista">Abrir a área do motorista</Link>
          </p>
        )}
        {erro && (
          <p className="lv-erro" role="alert">
            Não foi possível carregar seus fretes agora.
          </p>
        )}
        {!fretes && !erro && <p className="lv-aviso">Carregando...</p>}
        {fretes?.length === 0 && (
          <div className="lv-cartao lv-vazio">
            <strong>Você ainda não pediu nenhum frete.</strong>
            <span>
              Quando pedir, ele aparece aqui com a situação, o pagamento e o código de entrega.
            </span>
          </div>
        )}
        {fretes && fretes.length > 0 && (
          <ul className="lv-lista-fretes">
            {fretes.map((f) => (
              <li key={f.id}>
                <Link to={`/frete/${f.id}`} viewTransition>
                  <span className={`lv-tag lv-tag--${f.status}`}>{STATUS_DO_FRETE[f.status]}</span>
                  <strong>
                    {f.pickup.street} → {f.dropoff.street}
                  </strong>
                  <small>
                    {new Date(f.createdAt).toLocaleString('pt-BR')} ·{' '}
                    {formatarCentavos(f.totalCents)}
                  </small>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </LayoutPublico>
  )
}

const SITUACAO: Record<DriverStatus, string> = {
  rascunho: 'Cadastro incompleto',
  em_analise: 'Cadastro em análise',
  precisa_corrigir: 'Correção pedida',
  aprovado: 'Cadastro aprovado',
  recusado: 'Cadastro recusado',
}

/** Área do motorista: situação do cadastro e veículos, lidos da API. */
export function AreaMotorista() {
  const { usuario } = useAuth()
  const [dados, setDados] = useState<DriverOverview | null>(null)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    marketplace
      .driverOverview()
      .then(setDados)
      .catch(() => setErro(true))
  }, [])

  const editavel = dados && (dados.status === 'rascunho' || dados.status === 'precisa_corrigir')

  return (
    <LayoutPublico>
      <section className="lv-area">
        {erro && (
          <p className="lv-erro" role="alert">
            Não foi possível carregar a sua área agora.
          </p>
        )}
        {!dados && !erro && <p className="lv-aviso">Carregando...</p>}
        {dados && (
          <>
            <h1>Olá, {dados.name}</h1>
            <p className={`lv-situacao lv-situacao--${dados.status}`}>{SITUACAO[dados.status]}</p>
            {temPapel(usuario, 'cliente') && (
              <p className="lv-aviso">
                Sua conta também pede fretes. <Link to="/cliente">Abrir meus fretes</Link>
              </p>
            )}
            {editavel ? (
              <div className="lv-cartao lv-vazio">
                <strong>
                  {dados.status === 'rascunho'
                    ? 'Termine o cadastro para começar a rodar.'
                    : 'Nossa equipe pediu uma correção no seu cadastro.'}
                </strong>
                <span>São 6 etapas; o que você já salvou continua lá.</span>
                <Link to="/motoristas/cadastro" className="lv-botao" viewTransition>
                  {dados.status === 'rascunho' ? 'Continuar cadastro' : 'Corrigir cadastro'}
                </Link>
              </div>
            ) : (
              <div className="lv-cartao lv-vazio">
                <strong>
                  {dados.vehicles.length === 0
                    ? 'Nenhum veículo cadastrado.'
                    : dados.vehicles.map((v) => `${v.model} · ${v.plate}`).join(', ')}
                </strong>
                <span>
                  {dados.status === 'aprovado'
                    ? 'Com o cadastro aprovado, você fica online e recebe chamados próximos.'
                    : dados.status === 'em_analise'
                      ? 'Nossa equipe está conferindo seus documentos.'
                      : 'Fale com o suporte para entender a recusa.'}
                </span>
                <button type="button" className="lv-botao" disabled>
                  Ficar online (em breve)
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </LayoutPublico>
  )
}
