import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'

type Controle = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

function invalidosDe(form: HTMLFormElement): Controle[] {
  return Array.from(form.querySelectorAll<Controle>('input, select, textarea')).filter(
    (el) => !el.disabled && el.type !== 'hidden' && !el.checkValidity(),
  )
}

/**
 * Formulário que não bloqueia o botão: ao enviar com algo faltando, os campos obrigatórios vazios
 * ficam em vermelho (CSS `.lv-form-tentou :invalid`) e a tela rola até o primeiro. As regras são as
 * do próprio HTML (`required`, `pattern`, `minLength`); `conferirExtra` cobre o que não é campo
 * (pino no mapa, fotos), que fica contornado em vermelho pela classe `.lv-pendente`.
 */
export function FormObrigatorio({
  children,
  aoEnviar,
  conferirExtra,
  className = '',
}: {
  children: ReactNode
  aoEnviar: () => void | Promise<void>
  /** O que falta fora dos campos; lista vazia = nada. */
  conferirExtra?: () => string[]
  className?: string
}) {
  const ref = useRef<HTMLFormElement>(null)
  const [tentou, setTentou] = useState(false)

  function aoSubmeter(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const form = evento.currentTarget
    const invalidos = invalidosDe(form)
    form
      .querySelectorAll('[aria-invalid="true"]')
      .forEach((el) => el.removeAttribute('aria-invalid'))
    invalidos.forEach((el) => el.setAttribute('aria-invalid', 'true'))
    const faltaFora = (conferirExtra?.() ?? []).length > 0
    setTentou(true)

    if (invalidos[0]) {
      invalidos[0].scrollIntoView?.({ block: 'center', behavior: 'smooth' })
      invalidos[0].focus({ preventScroll: true })
    } else if (faltaFora) {
      form
        .querySelector<HTMLElement>('.lv-pendente')
        ?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
    } else {
      void aoEnviar()
    }
  }

  // Depois da primeira tentativa, o vermelho sai de cada campo assim que ele fica certo.
  useEffect(() => {
    const form = ref.current
    if (!tentou || !form) return
    form.querySelectorAll<Controle>('[aria-invalid="true"]').forEach((el) => {
      if (el.checkValidity?.()) el.removeAttribute('aria-invalid')
    })
  })

  return (
    <form
      ref={ref}
      className={`${className}${tentou ? ' lv-form-tentou' : ''}`}
      onSubmit={aoSubmeter}
      noValidate
    >
      {children}
    </form>
  )
}
