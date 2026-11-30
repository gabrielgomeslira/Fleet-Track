import { createContext, useContext } from 'react'
import type { Me, Role } from './types'

export interface AuthContextValue {
  usuario: Me | null
  carregando: boolean
  entrar: (email: string, senha: string) => Promise<Me>
  cadastrar: (
    nome: string,
    email: string,
    senha: string,
    papel: 'cliente' | 'motorista',
  ) => Promise<Me>
  sair: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

/** Área inicial de cada papel. */
export const AREA_DO_PAPEL: Record<Role, string> = {
  cliente: '/cliente',
  motorista: '/motorista',
  operacao: '/operacao',
}

/**
 * Destino depois do login: o `voltar` da URL só vale se for um caminho interno (começa com uma barra
 * só) e da área do próprio papel; senão, a área inicial do papel. Evita redirecionamento aberto.
 */
export function destinoDepoisDoLogin(papel: Role, voltar: string | null): string {
  const area = AREA_DO_PAPEL[papel]
  if (voltar && voltar.startsWith('/') && !voltar.startsWith('//') && voltar.startsWith(area)) {
    return voltar
  }
  return area
}

export function useAuth(): AuthContextValue {
  const contexto = useContext(AuthContext)
  if (!contexto) throw new Error('useAuth precisa estar dentro de <AuthProvider>.')
  return contexto
}
