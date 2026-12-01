import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ApiError, configuracao, pedidos } from '../api'
import type { Configuracao } from '../api'
import { useAuth } from '../sessao'
import {
  EVENTO_PREENCHER_CARTAO,
  EVENTO_PREENCHER_CODIGO,
  EVENTO_SMS,
  escutar,
  pedirPreenchimento,
} from './eventos'

const ROTULO: Record<string, string> = {
  cliente: 'cliente',
  motorista: 'motorista',
  operacao: 'operação',
}

/**
 * Barra de atalhos do ambiente de dev, num canto da tela: entrar com as contas de teste, preencher o
 * cartão de teste, ver o código do SMS simulado e pagar um Pix pendente na hora. Só aparece quando a
 * API diz que o ambiente é dev (GET /config); em prod ela nem é montada.
 */
export default function BarraDev() {
  const [config, setConfig] = useState<Configuracao | null>(null)
  const [aberta, setAberta] = useState(false)
  const [codigo, setCodigo] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const { entrar, sair, usuario } = useAuth()
  const navegar = useNavigate()
  const { pathname } = useLocation()

  useEffect(() => {
    configuracao()
      .then(setConfig)
      .catch(() => setConfig(null))
  }, [])

  useEffect(
    () =>
      escutar(EVENTO_SMS, (c) => {
        if (c) setCodigo(c)
      }),
    [],
  )

  if (config?.ambiente !== 'dev') return null

  const freteAberto = pathname.match(/^\/frete\/([0-9a-f-]{36})/)?.[1]

  async function entrarComo(email: string, papel: string) {
    setAviso(null)
    try {
      if (usuario) await sair()
      await entrar(email, config!.senha!)
      navegar(
        papel === 'operacao' ? '/operacao' : papel === 'motorista' ? '/motorista' : '/cliente',
      )
    } catch (e) {
      setAviso(e instanceof ApiError ? e.message : 'Não foi possível entrar.')
    }
  }

  async function pagarPix(id: string) {
    setAviso(null)
    try {
      await pedidos.pagarPixEmDev(id)
      setAviso('Pix pago. A tela atualiza em poucos segundos.')
    } catch (e) {
      setAviso(e instanceof ApiError ? e.message : 'Não foi possível pagar o Pix.')
    }
  }

  return (
    <div className={`lv-dev${aberta ? ' aberta' : ''}`}>
      <button
        type="button"
        className="lv-dev-botao"
        onClick={() => setAberta((v) => !v)}
        aria-expanded={aberta}
      >
        Dev
      </button>
      {aberta && (
        <div className="lv-dev-painel" role="region" aria-label="Atalhos de desenvolvimento">
          <strong>Ambiente de dev</strong>
          {config.contas.length > 0 && (
            <div className="lv-dev-grupo">
              <span>Entrar como</span>
              {config.contas.map((c) => (
                <button key={c.email} type="button" onClick={() => entrarComo(c.email, c.papel)}>
                  {ROTULO[c.papel] ?? c.papel}
                </button>
              ))}
            </div>
          )}
          <div className="lv-dev-grupo">
            <span>Pagamento</span>
            <button
              type="button"
              onClick={() => pedirPreenchimento(EVENTO_PREENCHER_CARTAO, 'aprovado')}
            >
              Cartão aprovado
            </button>
            <button
              type="button"
              onClick={() => pedirPreenchimento(EVENTO_PREENCHER_CARTAO, 'recusado')}
            >
              Cartão recusado
            </button>
            {freteAberto && (
              <button type="button" onClick={() => pagarPix(freteAberto)}>
                Pagar o Pix agora
              </button>
            )}
          </div>
          <div className="lv-dev-grupo">
            <span>SMS</span>
            {codigo ? (
              <>
                <code>{codigo}</code>
                <button
                  type="button"
                  onClick={() => pedirPreenchimento(EVENTO_PREENCHER_CODIGO, codigo)}
                >
                  Preencher
                </button>
              </>
            ) : (
              <small>O código aparece aqui depois do envio.</small>
            )}
          </div>
          {aviso && <p className="lv-dev-aviso">{aviso}</p>}
        </div>
      )}
    </div>
  )
}
