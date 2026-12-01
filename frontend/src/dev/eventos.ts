/**
 * Recados entre as telas e a barra de dev, por eventos do navegador. Em prod ninguém dispara nem
 * escuta: a API não devolve o código do SMS e a barra não existe.
 */
export const EVENTO_SMS = 'levai:dev-sms'
export const EVENTO_PREENCHER_CODIGO = 'levai:dev-preencher-codigo'
export const EVENTO_PREENCHER_CARTAO = 'levai:dev-preencher-cartao'

export function avisarCodigoSms(codigo: string) {
  window.dispatchEvent(new CustomEvent(EVENTO_SMS, { detail: codigo }))
}

export function pedirPreenchimento(evento: string, detalhe?: string) {
  window.dispatchEvent(new CustomEvent(evento, { detail: detalhe }))
}

/** Escuta um recado da barra; devolve a função que para de escutar (para o useEffect). */
export function escutar(evento: string, fazer: (detalhe: string | undefined) => void) {
  const ouvinte = (e: Event) => fazer((e as CustomEvent<string | undefined>).detail)
  window.addEventListener(evento, ouvinte)
  return () => window.removeEventListener(evento, ouvinte)
}
