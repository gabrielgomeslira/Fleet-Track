import { useRef, useState } from 'react'
import { ApiError, auth } from '../../api'
import { mascararCelular, soDigitos } from '../../pedido/mascaras'
import type { Me } from '../../types'
import { FormObrigatorio } from './Obrigatorios'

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
  const [codigoErrado, setCodigoErrado] = useState(false)
  const campoDoCodigo = useRef<HTMLInputElement>(null)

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
      setCodigo('')
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível mandar o código agora.')
    } finally {
      setEnviando(false)
    }
  }

  async function conferir() {
    setErro(null)
    setCodigoErrado(false)
    setEnviando(true)
    try {
      aoConfirmar(await auth.verifyPhoneCode(codigo))
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível conferir o código agora.')
      // Código recusado: o campo fica vermelho e já selecionado para digitar de novo.
      if (e instanceof ApiError && e.status === 400) {
        setCodigoErrado(true)
        requestAnimationFrame(() => campoDoCodigo.current?.select())
      }
    } finally {
      setEnviando(false)
    }
  }

  if (!enviadoPara) {
    return (
      <FormObrigatorio className="lv-subform" aoEnviar={enviar}>
        <h2>Confirme seu celular</h2>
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
          ref={campoDoCodigo}
          aria-invalid={codigoErrado || undefined}
          aria-describedby={erro ? 'erro-codigo' : undefined}
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          minLength={6}
          maxLength={6}
          className="lv-codigo"
          value={codigo}
          onChange={(e) => {
            setCodigo(soDigitos(e.target.value).slice(0, 6))
            setCodigoErrado(false)
          }}
        />
      </label>
      {erro && (
        <p className="lv-erro" id="erro-codigo" role="alert">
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
