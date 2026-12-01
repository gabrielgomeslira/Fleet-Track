import { useState } from 'react'
import { ApiError } from '../../api'
import { mascararCnpj, soDigitos } from '../../pedido/mascaras'
import { useAuth } from '../../sessao'
import type { Me } from '../../types'
import { FormObrigatorio, ListaDeFaltas } from './Obrigatorios'

const SENHA_MINIMA = 12

/**
 * Entrar ou criar conta no meio de um fluxo (pedido ou cadastro de motorista), sem sair da página.
 * Para cliente, a conta pode ser de pessoa ou de loja (com CNPJ).
 */
export default function FormConta({
  papel,
  tipoInicial = 'pessoa',
  abaInicial = 'criar',
  aoEntrar,
}: {
  papel: 'cliente' | 'motorista'
  tipoInicial?: 'pessoa' | 'loja'
  abaInicial?: 'criar' | 'entrar'
  aoEntrar: (eu: Me) => void
}) {
  const { entrar, cadastrar } = useAuth()
  const [aba, setAba] = useState(abaInicial)
  const [tipo, setTipo] = useState(tipoInicial)
  const [nome, setNome] = useState('')
  const [empresa, setEmpresa] = useState('')
  const [cnpj, setCnpj] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [errosCampo, setErrosCampo] = useState<Record<string, string[]>>({})
  const [enviando, setEnviando] = useState(false)
  const loja = papel === 'cliente' && tipo === 'loja'

  async function aoEnviar() {
    setErro(null)
    setErrosCampo({})
    if (aba === 'criar') {
      const erros: Record<string, string[]> = {}
      if (senha.length < SENHA_MINIMA)
        erros.password = [`A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`]
      if (loja && soDigitos(cnpj).length !== 14) erros.cnpj = ['O CNPJ tem 14 dígitos.']
      if (loja && !empresa.trim()) erros.companyName = ['Informe o nome da loja.']
      if (Object.keys(erros).length) {
        setErrosCampo(erros)
        return
      }
    }
    setEnviando(true)
    try {
      const eu =
        aba === 'entrar'
          ? await entrar(email, senha)
          : await cadastrar(
              nome,
              email,
              senha,
              papel,
              loja ? { cnpj: soDigitos(cnpj), companyName: empresa.trim() } : undefined,
            )
      aoEntrar(eu)
    } catch (falha) {
      if (falha instanceof ApiError) {
        setErro(Object.keys(falha.fieldErrors).length ? null : falha.message)
        setErrosCampo(falha.fieldErrors)
      } else {
        setErro('Não foi possível continuar agora.')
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
    <FormObrigatorio className="lv-subform" aoEnviar={aoEnviar}>
      <div className="lv-abas" role="tablist" aria-label="Conta">
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'criar'}
          className={aba === 'criar' ? 'ativo' : ''}
          onClick={() => setAba('criar')}
        >
          Criar conta
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'entrar'}
          className={aba === 'entrar' ? 'ativo' : ''}
          onClick={() => setAba('entrar')}
        >
          Já tenho conta
        </button>
      </div>

      {aba === 'criar' && papel === 'cliente' && (
        <fieldset className="lv-papel">
          <legend>A conta é para</legend>
          <label className={tipo === 'pessoa' ? 'ativo' : ''}>
            <input
              type="radio"
              name="tipo"
              checked={tipo === 'pessoa'}
              onChange={() => setTipo('pessoa')}
            />
            Mim (pessoa)
          </label>
          <label className={tipo === 'loja' ? 'ativo' : ''}>
            <input
              type="radio"
              name="tipo"
              checked={tipo === 'loja'}
              onChange={() => setTipo('loja')}
            />
            Minha loja (CNPJ)
          </label>
        </fieldset>
      )}

      {aba === 'criar' && (
        <label className="lv-campo" htmlFor="conta-nome">
          <span>{loja ? 'Seu nome (responsável)' : 'Nome'}</span>
          <input
            id="conta-nome"
            autoComplete="name"
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
          {erroDe('name')}
        </label>
      )}
      {aba === 'criar' && loja && (
        <div className="lv-campos lv-campos--dois">
          <label className="lv-campo" htmlFor="conta-empresa">
            <span>Nome da loja</span>
            <input
              id="conta-empresa"
              autoComplete="organization"
              required
              value={empresa}
              onChange={(e) => setEmpresa(e.target.value)}
            />
            {erroDe('companyName')}
          </label>
          <label className="lv-campo" htmlFor="conta-cnpj">
            <span>CNPJ</span>
            <input
              id="conta-cnpj"
              inputMode="numeric"
              placeholder="00.000.000/0000-00"
              required
              minLength={18}
              value={cnpj}
              onChange={(e) => setCnpj(mascararCnpj(e.target.value))}
            />
            {erroDe('cnpj')}
          </label>
        </div>
      )}
      <label className="lv-campo" htmlFor="conta-email">
        <span>E-mail</span>
        <input
          id="conta-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-describedby={errosCampo.email ? 'erro-email' : undefined}
        />
        {erroDe('email')}
      </label>
      <label className="lv-campo" htmlFor="conta-senha">
        <span>{aba === 'criar' ? `Senha (mínimo de ${SENHA_MINIMA} caracteres)` : 'Senha'}</span>
        <input
          id="conta-senha"
          type="password"
          autoComplete={aba === 'criar' ? 'new-password' : 'current-password'}
          required
          minLength={aba === 'criar' ? SENHA_MINIMA : undefined}
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          aria-describedby={errosCampo.password ? 'erro-password' : undefined}
        />
        {erroDe('password')}
      </label>
      {erro && (
        <p className="lv-erro" role="alert">
          {erro}
        </p>
      )}
      <ListaDeFaltas />
      <button type="submit" className="lv-botao lv-botao--grande" disabled={enviando}>
        {enviando
          ? 'Um momento...'
          : aba === 'criar'
            ? 'Criar conta e continuar'
            : 'Entrar e continuar'}
      </button>
    </FormObrigatorio>
  )
}
