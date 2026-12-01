import { useEffect, useState } from 'react'
import { ApiError, auth } from '../../api'
import { mascararCelular, soDigitos } from '../../pedido/mascaras'
import type { Me } from '../../types'
import { FormObrigatorio } from './Obrigatorios'
import { EVENTO_PREENCHER_CODIGO, avisarCodigoSms, escutar } from '../../dev/eventos'

/**
 * Confirma o celular com um código de 6 dígitos. No estudo o SMS é simulado: o código volta na
 * resposta e aparece aqui, avisado como tal.
 */
export default function ConfirmarCelular({ aoConfirmar }: { aoConfirmar: (eu: Me) => void }) {
  const [celular, setCelular] = useState('')
  const [codigo, setCodigo] = useState('')
  const [enviadoPara, setEnviadoPara] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  // Dev: a barra de dev pode preencher o código simulado.
  useEffect(
    () =>
      escutar(EVENTO_PREENCHER_CODIGO, (c) => {
        if (c) setCodigo(c)
      }),
    [],
  )

  async function enviar() {
    setErro(null)
    if (soDigitos(celular).length !== 11) {
      setErro('Informe o celular com DDD, por exemplo (11) 91234-5678.')
      return
    }
    setEnviando(true)
    try {
      const r = await auth.sendPhoneCode(soDigitos(celular))
      setEnviadoPara(r.sentTo)
      if (r.demoCode) avisarCodigoSms(r.demoCode)
      setCodigo('')
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível mandar o código agora.')
    } finally {
      setEnviando(false)
    }
  }

  async function conferir() {
    setErro(null)
    setEnviando(true)
    try {
      aoConfirmar(await auth.verifyPhoneCode(codigo))
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível conferir o código agora.')
    } finally {
      setEnviando(false)
    }
  }

  if (!enviadoPara) {
    return (
      <FormObrigatorio className="lv-subform" aoEnviar={enviar}>
        <h2>Confirme seu celular</h2>
        <p>
          O motorista fala com você por ele, e é por ele que avisamos quando o frete for aceito.
        </p>
        <label className="lv-campo" htmlFor="celular">
          <span>Celular com DDD</span>
          <input
            id="celular"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="(11) 91234-5678"
            required
            minLength={15}
            value={celular}
            onChange={(e) => setCelular(mascararCelular(e.target.value))}
          />
        </label>
        {erro && (
          <p className="lv-erro" role="alert">
            {erro}
          </p>
        )}
        <button type="submit" className="lv-botao lv-botao--grande" disabled={enviando}>
          {enviando ? 'Enviando...' : 'Mandar código por SMS'}
        </button>
      </FormObrigatorio>
    )
  }

  return (
    <FormObrigatorio className="lv-subform" aoEnviar={conferir}>
      <h2>Digite o código</h2>
      <p>Mandamos 6 dígitos para {enviadoPara}. O código vale 10 minutos.</p>
      <label className="lv-campo" htmlFor="codigo">
        <span>Código</span>
        <input
          id="codigo"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          minLength={6}
          maxLength={6}
          className="lv-codigo"
          value={codigo}
          onChange={(e) => setCodigo(soDigitos(e.target.value).slice(0, 6))}
        />
      </label>
      {erro && (
        <p className="lv-erro" role="alert">
          {erro}
        </p>
      )}
      <button
        type="submit"
        className="lv-botao lv-botao--grande"
        disabled={enviando || codigo.length !== 6}
      >
        {enviando ? 'Conferindo...' : 'Confirmar'}
      </button>
      <button type="button" className="lv-link-botao" onClick={() => setEnviadoPara(null)}>
        Trocar o número ou mandar de novo
      </button>
    </FormObrigatorio>
  )
}
