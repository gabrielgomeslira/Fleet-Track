import { useEffect, useRef } from 'react'

/**
 * Revela o elemento quando ele entra na tela (classe `lv-revelado`). Sem IntersectionObserver (testes,
 * navegador antigo) mostra na hora; com movimento reduzido, o CSS tira a animação.
 */
export function useRevelar<T extends HTMLElement>() {
  const ref = useRef<T>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      el.classList.add('lv-revelado')
      return
    }
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (entrada.isIntersecting) {
            entrada.target.classList.add('lv-revelado')
            observador.unobserve(entrada.target)
          }
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.1 },
    )
    observador.observe(el)
    return () => observador.disconnect()
  }, [])

  return ref
}
