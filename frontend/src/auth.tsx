import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { auth } from './api'
import { AREA_DO_PAPEL, AuthContext, temPapel, useAuth } from './sessao'
import type { Me, Role } from './types'

/** Guarda a sessão da pessoa (cookie HttpOnly no servidor; aqui só quem ela é e o papel). */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Me | null>(null)
  const [carregando, setCarregando] = useState(true)

  useEffect(() => {
    let cancelado = false
    auth
      .me()
      .then((eu) => {
        if (!cancelado) setUsuario(eu)
      })
      .catch(() => {
        if (!cancelado) setUsuario(null)
      })
      .finally(() => {
        if (!cancelado) setCarregando(false)
      })
    return () => {
      cancelado = true
    }
  }, [])

  const entrar = useCallback(async (email: string, senha: string) => {
    const eu = await auth.login(email, senha)
    setUsuario(eu)
    return eu
  }, [])

  const cadastrar = useCallback(
    async (
      nome: string,
      email: string,
      senha: string,
      papel: 'cliente' | 'motorista',
      loja?: { cnpj: string; companyName: string },
    ) => {
      const eu = await auth.register(nome, email, senha, papel, loja)
      setUsuario(eu)
      return eu
    },
    [],
  )

  const sair = useCallback(async () => {
    try {
      await auth.logout()
    } finally {
      setUsuario(null)
    }
  }, [])

  const atualizar = useCallback((eu: Me) => setUsuario(eu), [])

  const valor = useMemo(
    () => ({ usuario, carregando, entrar, cadastrar, sair, atualizar }),
    [usuario, carregando, entrar, cadastrar, sair, atualizar],
  )
  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}

/**
 * Só mostra o conteúdo para quem tem o papel pedido. Sem sessão, vai para o login e volta depois;
 * com outro papel, vai para a área do próprio papel.
 */
export function RequireRole({ papel, children }: { papel: Role; children: ReactNode }) {
  const { usuario, carregando } = useAuth()
  const local = useLocation()

  if (carregando) {
    return <div className="loading">Carregando...</div>
  }
  if (!usuario) {
    const voltar = encodeURIComponent(local.pathname + local.search)
    return <Navigate to={`/entrar?voltar=${voltar}`} replace />
  }
  if (!temPapel(usuario, papel)) {
    return <Navigate to={AREA_DO_PAPEL[usuario.role]} replace />
  }
  return <>{children}</>
}
