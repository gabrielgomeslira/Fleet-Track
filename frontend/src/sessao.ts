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
    loja?: { cnpj: string; companyName: string },
  ) => Promise<Me>
  sair: () => Promise<void>
  /** Troca o usuário em memória depois de uma ação que muda a conta (perfil somado, celular). */
  atualizar: (eu: Me) => void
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
export function destinoDepoisDoLogin(
  papel: Role,
  voltar: string | null,
  papeis: Role[] = [papel],
): string {
  const area = AREA_DO_PAPEL[papel]
  if (voltar && voltar.startsWith('/') && !voltar.startsWith('//')) {
    // O pedido e o cadastro de motorista são de quem está entrando, qualquer que seja o papel.
    if (['/pedir', '/motoristas', '/frete'].some((p) => voltar.startsWith(p))) return voltar
    if (papeis.some((p) => voltar.startsWith(AREA_DO_PAPEL[p]))) return voltar
  }
  return area
}

export function temPapel(eu: Me | null, papel: Role): boolean {
  return !!eu && (eu.roles ?? [eu.role]).includes(papel)
}

export function useAuth(): AuthContextValue {
  const contexto = useContext(AuthContext)
  if (!contexto) throw new Error('useAuth precisa estar dentro de <AuthProvider>.')
  return contexto
}
