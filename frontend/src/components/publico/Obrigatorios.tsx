import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'

type Controle = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

const FaltasContext = createContext<string[]>([])

/** Nome que a pessoa lê para um campo: o rótulo dele e, se houver, o grupo (Coleta, Entrega...). */
function nomeDoCampo(el: Controle): string {
  const rotulo =
    el.closest('.lv-campo')?.querySelector('span')?.textContent?.replace('*', '').trim() ||
    el.getAttribute('aria-label') ||
    el.name
  const grupo = el.closest<HTMLElement>('[data-grupo]')?.dataset.grupo
  // Sigla (UF, CPF, CVV) fica como está; o resto começa minúsculo no meio da frase.
  const sigla = /^[A-Z]{2,}(?![a-z])/.test(rotulo)
  const nome = sigla ? rotulo : rotulo.charAt(0).toLowerCase() + rotulo.slice(1)
  return grupo ? `${nome} da ${grupo}` : nome
}

/**
 * Formulário que não bloqueia o botão: ao enviar com algo faltando, os campos obrigatórios vazios
 * ficam em vermelho (CSS `.lv-form-tentou :invalid`), a tela rola até o primeiro e uma linha
 * "Falta: ..." diz o que preencher. As regras são as do próprio HTML (`required`, `pattern`,
 * `minLength`); `conferirExtra` cobre o que não é campo (pino no mapa, fotos).
 */
export function FormObrigatorio({
  children,
  aoEnviar,
  conferirExtra,
  className = '',
}: {
  children: ReactNode
  aoEnviar: () => void | Promise<void>
  conferirExtra?: () => string[]
  className?: string
}) {
  const ref = useRef<HTMLFormElement>(null)
  const [tentou, setTentou] = useState(false)
  const [faltas, setFaltas] = useState<string[]>([])
  // A conferência extra lê o estado mais novo do rascunho, não o da renderização do clique.
  const extra = useRef(conferirExtra)
  useEffect(() => {
    extra.current = conferirExtra
  })

  function conferir(form: HTMLFormElement): string[] {
    const invalidos = Array.from(form.querySelectorAll<Controle>('input, select, textarea')).filter(
      (el) => !el.disabled && el.type !== 'hidden' && !el.checkValidity(),
    )
    form
      .querySelectorAll('[aria-invalid="true"]')
      .forEach((el) => el.removeAttribute('aria-invalid'))
    invalidos.forEach((el) => el.setAttribute('aria-invalid', 'true'))
    const nomes = [...new Set(invalidos.map(nomeDoCampo)), ...(conferirExtra?.() ?? [])]
    if (invalidos[0]) {
      invalidos[0].scrollIntoView?.({ block: 'center', behavior: 'smooth' })
      invalidos[0].focus({ preventScroll: true })
    } else if (nomes.length) {
      form
        .querySelector<HTMLElement>('.lv-pendente')
        ?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
    }
    return nomes
  }

  function aoSubmeter(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const nomes = conferir(evento.currentTarget)
    setTentou(true)
    setFaltas(nomes)
    if (nomes.length === 0) void aoEnviar()
  }

  // Depois da primeira tentativa, a lista e o vermelho acompanham o que a pessoa preenche: roda a
  // cada renderização (o formulário renderiza de novo quando o rascunho muda) e só grava se mudou.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- setFaltas só grava quando a lista muda
  useEffect(() => {
    const form = ref.current
    if (!tentou || !form) return
    const invalidos = Array.from(form.querySelectorAll<Controle>('input, select, textarea')).filter(
      (el) => !el.disabled && el.type !== 'hidden' && !el.checkValidity(),
    )
    form.querySelectorAll<Controle>('[aria-invalid="true"]').forEach((el) => {
      if (el.checkValidity?.()) el.removeAttribute('aria-invalid')
    })
    const nomes = [...new Set(invalidos.map(nomeDoCampo)), ...(extra.current?.() ?? [])]
    setFaltas((atual) => (atual.join('|') === nomes.join('|') ? atual : nomes))
  })

  return (
    <form
      ref={ref}
      className={`${className}${tentou ? ' lv-form-tentou' : ''}`}
      onSubmit={aoSubmeter}
      noValidate
    >
      <FaltasContext.Provider value={tentou ? faltas : []}>{children}</FaltasContext.Provider>
    </form>
  )
}

/** Linha "Falta: ..." perto do botão de avançar. */
export function ListaDeFaltas() {
  const faltas = useContext(FaltasContext)
  if (faltas.length === 0) return null
  return (
    <p className="lv-faltas" role="alert">
      Falta: {faltas.join(', ')}.
    </p>
  )
}
