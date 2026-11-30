import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { ApiError, auth } from '../../api'
import ConfirmarCelular from '../../components/publico/ConfirmarCelular'
import FormConta from '../../components/publico/FormConta'
import { temPapel, useAuth } from '../../sessao'
import Moldura from './Moldura'

/**
 * Conta só no fim do pedido: entra ou cria (pessoa ou loja), soma o perfil de cliente se a conta for
 * só de motorista e confirma o celular. Com tudo pronto, segue para o pagamento.
 */
export default function Conta() {
  const { usuario, carregando, atualizar } = useAuth()
  const [erro, setErro] = useState<string | null>(null)
  const [somando, setSomando] = useState(false)

  if (carregando) {
    return <div className="loading">Carregando...</div>
  }
  if (usuario && temPapel(usuario, 'cliente') && usuario.phoneVerified) {
    return <Navigate to="/pedir/pagamento" replace />
  }

  async function somarCliente() {
    setSomando(true)
    setErro(null)
    try {
      atualizar(await auth.addCustomerProfile())
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível ativar agora.')
    } finally {
      setSomando(false)
    }
  }

  return (
    <Moldura
      etapa={4}
      titulo={usuario ? `Quase lá, ${usuario.name.split(' ')[0]}` : 'Falta só a sua conta'}
      subtitulo="O pedido fica guardado enquanto você entra: nada do que preencheu se perde."
    >
      {!usuario && <FormConta papel="cliente" aoEntrar={() => undefined} />}
      {usuario && !temPapel(usuario, 'cliente') && (
        <div className="lv-subform">
          <h2>Use a mesma conta para pedir fretes</h2>
          <p>
            Sua conta é de motorista. Ative o perfil de cliente: continua um login só, e você pode
            pedir e fazer fretes.
          </p>
          {erro && (
            <p className="lv-erro" role="alert">
              {erro}
            </p>
          )}
          <button
            type="button"
            className="lv-botao lv-botao--grande"
            onClick={somarCliente}
            disabled={somando}
          >
            {somando ? 'Ativando...' : 'Ativar perfil de cliente'}
          </button>
        </div>
      )}
      {usuario && temPapel(usuario, 'cliente') && !usuario.phoneVerified && (
        <ConfirmarCelular aoConfirmar={atualizar} />
      )}
    </Moldura>
  )
}
