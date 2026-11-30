import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ApiError } from '../api'
import { AREA_DO_PAPEL, useAuth } from '../sessao'
import { CenaConta } from '../components/ilustracoes/Cenas'
import LayoutPublico from './LayoutPublico'

type Papel = 'cliente' | 'motorista'

const SENHA_MINIMA = 12

export default function Cadastro() {
  const { usuario, cadastrar } = useAuth()
  const [parametros] = useSearchParams()
  const navegar = useNavigate()
  const [papel, setPapel] = useState<Papel>(
    parametros.get('papel') === 'motorista' ? 'motorista' : 'cliente',
  )
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [errosCampo, setErrosCampo] = useState<Record<string, string[]>>({})
  const [enviando, setEnviando] = useState(false)

  if (usuario) {
    return <Navigate to={AREA_DO_PAPEL[usuario.role]} replace />
  }

  async function aoEnviar(evento: FormEvent) {
    evento.preventDefault()
    setErro(null)
    setErrosCampo({})
    if (senha.length < SENHA_MINIMA) {
      setErrosCampo({ password: [`A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`] })
      return
    }
    setEnviando(true)
    try {
      const eu = await cadastrar(nome, email, senha, papel)
      navegar(AREA_DO_PAPEL[eu.role], { replace: true })
    } catch (falha) {
      if (falha instanceof ApiError) {
        setErro(Object.keys(falha.fieldErrors).length ? null : falha.message)
        setErrosCampo(falha.fieldErrors)
      } else {
        setErro('Não foi possível criar a conta agora.')
      }
    } finally {
      setEnviando(false)
    }
  }

  const erroDe = (campo: string) =>
    errosCampo[campo]?.length ? (
      <span className="lv-erro-campo" id={`erro-${campo}`}>
        {errosCampo[campo].join(' ')}
      </span>
    ) : null

  return (
    <LayoutPublico>
      <div className="lv-conta">
        <div className="lv-conta-arte">
          <CenaConta />
          <p>
            Crie a conta em um minuto: para pedir fretes ou para fazer fretes com o seu veículo.
          </p>
        </div>
        <form className="lv-formulario" onSubmit={aoEnviar} noValidate>
          <h1>Criar conta</h1>
          <fieldset className="lv-papel">
            <legend>Você quer</legend>
            <label className={papel === 'cliente' ? 'ativo' : ''}>
              <input
                type="radio"
                name="papel"
                value="cliente"
                checked={papel === 'cliente'}
                onChange={() => setPapel('cliente')}
              />
              Pedir fretes
            </label>
            <label className={papel === 'motorista' ? 'ativo' : ''}>
              <input
                type="radio"
                name="papel"
                value="motorista"
                checked={papel === 'motorista'}
                onChange={() => setPapel('motorista')}
              />
              Dirigir e fazer fretes
            </label>
          </fieldset>
          <label className="lv-campo">
            <span>Nome</span>
            <input
              autoComplete="name"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
            />
            {erroDe('name')}
          </label>
          <label className="lv-campo">
            <span>E-mail</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-describedby={errosCampo.email ? 'erro-email' : undefined}
              required
            />
            {erroDe('email')}
          </label>
          <label className="lv-campo">
            <span>Senha (mínimo de {SENHA_MINIMA} caracteres)</span>
            <input
              type="password"
              autoComplete="new-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              aria-describedby={errosCampo.password ? 'erro-password' : undefined}
              required
            />
            {erroDe('password')}
          </label>
          {erro && (
            <p className="lv-erro" role="alert">
              {erro}
            </p>
          )}
          <button type="submit" className="lv-botao lv-botao--grande" disabled={enviando}>
            {enviando ? 'Criando...' : 'Criar conta'}
          </button>
          <p className="lv-rodape-form">
            Já tem conta? <Link to="/entrar">Entrar</Link>
          </p>
        </form>
      </div>
    </LayoutPublico>
  )
}
