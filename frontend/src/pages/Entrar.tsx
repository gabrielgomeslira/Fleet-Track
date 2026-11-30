import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { ApiError } from '../api'
import { destinoDepoisDoLogin, useAuth } from '../sessao'
import ilustracaoConta from '../assets/undraw/pedido-entregue.svg'
import LayoutPublico from './LayoutPublico'

export default function Entrar() {
  const { usuario, entrar } = useAuth()
  const [parametros] = useSearchParams()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  // Com sessão (inclusive logo depois do login), o destino é um só: o "voltar" válido ou a área do
  // papel. Um único lugar decide, para o redirecionamento não disputar com o do formulário.
  if (usuario) {
    return (
      <Navigate
        to={destinoDepoisDoLogin(usuario.role, parametros.get('voltar'), usuario.roles)}
        replace
      />
    )
  }

  async function aoEnviar(evento: FormEvent) {
    evento.preventDefault()
    setErro(null)
    setEnviando(true)
    try {
      await entrar(email, senha)
    } catch (falha) {
      setErro(falha instanceof ApiError ? falha.message : 'Não foi possível entrar agora.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <LayoutPublico>
      <div className="lv-conta">
        <div className="lv-conta-arte">
          <img className="lv-ilustracao" src={ilustracaoConta} alt="" width={790} height={800} />
          <p>Que bom ter você de volta. Seus fretes e o trajeto de cada um ficam aqui.</p>
        </div>
        <form className="lv-formulario" onSubmit={aoEnviar} noValidate>
          <h1>Entrar</h1>
          <label className="lv-campo">
            <span>E-mail</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label className="lv-campo">
            <span>Senha</span>
            <input
              type="password"
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
            />
          </label>
          {erro && (
            <p className="lv-erro" role="alert">
              {erro}
            </p>
          )}
          <button type="submit" className="lv-botao lv-botao--grande" disabled={enviando}>
            {enviando ? 'Entrando...' : 'Entrar'}
          </button>
          <p className="lv-rodape-form">
            Ainda não tem conta? <Link to="/cadastro">Crie a sua</Link> ou{' '}
            <Link to="/pedir/enderecos">peça um frete sem conta</Link>
          </p>
        </form>
      </div>
    </LayoutPublico>
  )
}
