import { useEffect, useState } from 'react'
import { marketplace } from '../api'
import { useAuth } from '../sessao'
import type { DriverOverview } from '../types'
import LayoutPublico from './LayoutPublico'

/** Área do cliente na fase 0: a conta existe; pedir frete chega com a frente de loja (fase 1). */
export function AreaCliente() {
  const { usuario } = useAuth()

  return (
    <LayoutPublico>
      <section className="lv-area">
        <h1>Olá, {usuario?.name}</h1>
        <div className="lv-cartao lv-vazio">
          <strong>Você ainda não pediu nenhum frete.</strong>
          <span>Quando pedir, ele aparece aqui com o motorista, o trajeto e o recibo.</span>
          <button type="button" className="lv-botao" disabled>
            Pedir frete (em breve)
          </button>
        </div>
      </section>
    </LayoutPublico>
  )
}

const SITUACAO: Record<DriverOverview['status'], string> = {
  pendente: 'Cadastro em análise',
  aprovado: 'Cadastro aprovado',
  recusado: 'Cadastro recusado',
}

/** Área do motorista na fase 0: situação do cadastro e veículos, lidos da API. */
export function AreaMotorista() {
  const [dados, setDados] = useState<DriverOverview | null>(null)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    marketplace
      .driverOverview()
      .then(setDados)
      .catch(() => setErro(true))
  }, [])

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
            <div className="lv-cartao lv-vazio">
              <strong>
                {dados.vehicles.length === 0
                  ? 'Nenhum veículo cadastrado.'
                  : `${dados.vehicles.length} veículo(s) cadastrado(s).`}
              </strong>
              <span>Com um veículo aprovado, você fica online e recebe chamados próximos.</span>
              <button type="button" className="lv-botao" disabled>
                Ficar online (em breve)
              </button>
            </div>
          </>
        )}
      </section>
    </LayoutPublico>
  )
}
