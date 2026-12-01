import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { ApiError, pedidos } from '../../api'
import { formatarCentavos } from '../../formatos'
import {
  bandeiraDoCartao,
  cpfValido,
  luhnValido,
  mascararCartao,
  mascararCpf,
  mascararValidade,
  soDigitos,
} from '../../pedido/mascaras'
import { usePedido } from '../../pedido/rascunho'
import { useValidade } from '../../pedido/useValidade'
import { temPapel, useAuth } from '../../sessao'
import Moldura from './Moldura'
import { EVENTO_PREENCHER_CARTAO, escutar } from '../../dev/eventos'
import { FormObrigatorio, ListaDeFaltas } from '../../components/publico/Obrigatorios'

type Metodo = 'cartao' | 'pix'

export default function Pagamento() {
  const { usuario, carregando } = useAuth()
  const { rascunho, fotos } = usePedido()
  const { texto, vencida, recalcular } = useValidade()
  const navegar = useNavigate()
  const [metodo, setMetodo] = useState<Metodo>('cartao')
  const [numero, setNumero] = useState('')
  const [titular, setTitular] = useState('')
  const [cpf, setCpf] = useState('')
  const [validade, setValidade] = useState('')
  const [cvv, setCvv] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  // Dev: a barra de dev preenche um cartão de teste aprovado ou recusado (final 0002).
  useEffect(
    () =>
      escutar(EVENTO_PREENCHER_CARTAO, (tipo) => {
        setMetodo('cartao')
        setNumero(tipo === 'recusado' ? '4000 0000 0000 0002' : '4111 1111 1111 1111')
        setTitular('CLIENTE TESTE')
        setCpf('529.982.247-25')
        setValidade('12/30')
        setCvv('123')
      }),
    [],
  )

  if (carregando) {
    return <div className="loading">Carregando...</div>
  }
  if (!usuario || !temPapel(usuario, 'cliente') || !usuario.phoneVerified) {
    return <Navigate to="/pedir/conta" replace />
  }

  const total = rascunho.quote?.result.price?.totalCents ?? 0
  const bandeira = bandeiraDoCartao(numero)

  function conferirCartao(): string | null {
    if (!luhnValido(numero)) return 'Confira o número do cartão.'
    if (!bandeira) return 'Aceitamos Visa, Mastercard, Elo, American Express e Hipercard.'
    if (titular.trim().length < 3) return 'Informe o nome como está no cartão.'
    if (!cpfValido(cpf)) return 'Confira o CPF do titular.'
    const [mes, ano] = validade.split('/').map(Number)
    const agora = new Date()
    const fimDaValidade = new Date(2000 + (ano || 0), mes || 0, 1)
    if (!mes || mes > 12 || fimDaValidade <= agora) return 'Confira a validade do cartão.'
    if (soDigitos(cvv).length < 3) return 'Confira o código de segurança.'
    return null
  }

  async function aoPagar() {
    setErro(null)
    setAviso(null)
    if (metodo === 'cartao') {
      const problema = conferirCartao()
      if (problema) {
        setErro(problema)
        return
      }
    }
    setEnviando(true)
    try {
      let cotacao = rascunho.quote!
      if (vencida) {
        // Cotação vencida: recalcula e só cobra depois de o cliente ver o preço novo.
        const nova = await recalcular()
        if (nova.result.price?.totalCents !== total) {
          setAviso(
            `A cotação venceu e o preço mudou para ${formatarCentavos(nova.result.price?.totalCents ?? 0)}. Confira e pague de novo.`,
          )
          return
        }
        cotacao = nova
      }
      const [mes, ano] = validade.split('/').map(Number)
      const frete = await pedidos.pedir(
        cotacao.id,
        cotacao.token,
        metodo === 'pix'
          ? { method: 'pix' }
          : {
              method: 'cartao',
              card: {
                number: soDigitos(numero),
                holderName: titular.trim(),
                holderCpf: soDigitos(cpf),
                expMonth: mes,
                expYear: 2000 + ano,
                cvv: soDigitos(cvv),
              },
            },
        fotos,
      )
      // O rascunho é apagado na tela do frete: apagar aqui faria a guarda das etapas voltar para
      // os endereços antes de a navegação acontecer.
      navegar(`/frete/${frete.id}`, {
        replace: true,
        viewTransition: true,
        state: { pedidoConcluido: true },
      })
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível concluir o pagamento agora.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Moldura
      etapa={5}
      titulo="Pagamento"
      subtitulo="Escolha como pagar. No cartão, o valor só é cobrado na entrega."
    >
      <FormObrigatorio className="lv-pagamento" aoEnviar={aoPagar}>
        <div
          className="lv-escolha lv-escolha--grande"
          role="radiogroup"
          aria-label="Forma de pagamento"
        >
          <label className={metodo === 'cartao' ? 'ativo' : ''}>
            <input
              type="radio"
              name="metodo"
              checked={metodo === 'cartao'}
              onChange={() => setMetodo('cartao')}
            />
            <strong>Cartão de crédito</strong>
            <small>O valor fica reservado e só é cobrado na entrega.</small>
          </label>
          <label className={metodo === 'pix' ? 'ativo' : ''}>
            <input
              type="radio"
              name="metodo"
              checked={metodo === 'pix'}
              onChange={() => setMetodo('pix')}
            />
            <strong>Pix</strong>
            <small>Pago agora. Se ninguém aceitar, o valor volta sozinho.</small>
          </label>
        </div>

        {metodo === 'cartao' ? (
          <div className="lv-cartao-form">
            <label className="lv-campo" htmlFor="cartao-numero">
              <span>
                Número do cartão {bandeira && <em className="lv-bandeira">{bandeira}</em>}
              </span>
              <input
                id="cartao-numero"
                inputMode="numeric"
                autoComplete="cc-number"
                required
                placeholder="0000 0000 0000 0000"
                value={numero}
                onChange={(e) => setNumero(mascararCartao(e.target.value))}
              />
            </label>
            <label className="lv-campo" htmlFor="cartao-nome">
              <span>Nome no cartão</span>
              <input
                id="cartao-nome"
                autoComplete="cc-name"
                required
                value={titular}
                onChange={(e) => setTitular(e.target.value.toUpperCase())}
              />
            </label>
            <div className="lv-campos lv-campos--tres">
              <label className="lv-campo" htmlFor="cartao-cpf">
                <span>CPF do titular</span>
                <input
                  id="cartao-cpf"
                  inputMode="numeric"
                  placeholder="000.000.000-00"
                  required
                  minLength={14}
                  value={cpf}
                  onChange={(e) => setCpf(mascararCpf(e.target.value))}
                />
              </label>
              <label className="lv-campo" htmlFor="cartao-validade">
                <span>Validade</span>
                <input
                  id="cartao-validade"
                  inputMode="numeric"
                  autoComplete="cc-exp"
                  required
                  minLength={5}
                  placeholder="MM/AA"
                  value={validade}
                  onChange={(e) => setValidade(mascararValidade(e.target.value))}
                />
              </label>
              <label className="lv-campo" htmlFor="cartao-cvv">
                <span>CVV</span>
                <input
                  id="cartao-cvv"
                  inputMode="numeric"
                  autoComplete="cc-csc"
                  required
                  minLength={3}
                  maxLength={4}
                  value={cvv}
                  onChange={(e) => setCvv(soDigitos(e.target.value).slice(0, 4))}
                />
              </label>
            </div>
          </div>
        ) : (
          <div className="lv-pix">
            <p>
              Na próxima tela você recebe o código Pix copia e cola. A busca pelo motorista começa
              assim que o pagamento entrar.
            </p>
          </div>
        )}

        <p className={`lv-validade${vencida ? ' lv-validade--vencida' : ''}`}>
          {vencida
            ? 'A cotação venceu: ao pagar, o preço é recalculado.'
            : `Preço válido por ${texto}.`}
        </p>
        {aviso && (
          <p className="lv-aviso-forte" role="status">
            {aviso}
          </p>
        )}
        {erro && (
          <p className="lv-erro" role="alert">
            {erro}
          </p>
        )}
        <div className="lv-etapa-acoes">
          <button
            type="button"
            className="lv-botao lv-botao--contorno"
            onClick={() => navegar('/pedir/resumo')}
          >
            Voltar
          </button>
          <ListaDeFaltas />
          <button type="submit" className="lv-botao lv-botao--grande" disabled={enviando}>
            {enviando
              ? 'Processando...'
              : `${metodo === 'pix' ? 'Pagar com Pix' : 'Reservar no cartão'} ${formatarCentavos(total)}`}
          </button>
        </div>
      </FormObrigatorio>
    </Moldura>
  )
}
