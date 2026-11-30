import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { AREA_DO_PAPEL, useAuth } from '../sessao'
import ilustracaoConta from '../assets/undraw/pedido-entregue.svg'
import FormConta from '../components/publico/FormConta'
import LayoutPublico from './LayoutPublico'

type Perfil = 'pessoa' | 'loja' | 'motorista'

const PERFIS: { valor: Perfil; titulo: string; texto: string }[] = [
  {
    valor: 'pessoa',
    titulo: 'Pedir fretes para mim',
    texto: 'Mudança, compra grande, móvel usado.',
  },
  {
    valor: 'loja',
    titulo: 'Enviar pela minha loja',
    texto: 'Conta com CNPJ para entregas do dia a dia.',
  },
  {
    valor: 'motorista',
    titulo: 'Dirigir e fazer fretes',
    texto: 'Cadastre o veículo e receba chamados perto.',
  },
]

function perfilDaUrl(p: URLSearchParams): Perfil | null {
  if (p.get('papel') === 'motorista') return 'motorista'
  if (p.get('tipo') === 'loja') return 'loja'
  if (p.get('papel') === 'cliente') return 'pessoa'
  return null
}

/** Criar conta em duas etapas: para que é a conta, depois os dados. */
export default function Cadastro() {
  const { usuario } = useAuth()
  const [parametros] = useSearchParams()
  const [perfil, setPerfil] = useState<Perfil | null>(() => perfilDaUrl(parametros))

  // Com sessão (inclusive logo depois de criar a conta) um lugar só decide o destino: motorista segue
  // para as etapas do cadastro; cliente vai para a própria área.
  if (usuario) {
    return (
      <Navigate
        to={perfil === 'motorista' ? '/motoristas/cadastro' : AREA_DO_PAPEL[usuario.role]}
        replace
      />
    )
  }

  return (
    <LayoutPublico>
      <div className="lv-conta">
        <div className="lv-conta-arte">
          <img className="lv-ilustracao" src={ilustracaoConta} alt="" width={790} height={800} />
          <p>Um login só para tudo: a mesma conta pode pedir fretes e, se quiser, dirigir.</p>
        </div>
        <div className="lv-formulario lv-etapa-entrar" key={perfil ?? 'escolha'}>
          <p className="lv-passo-contador">Etapa {perfil ? 2 : 1} de 2</p>
          {!perfil ? (
            <>
              <h1>Criar conta</h1>
              <div className="lv-perfis" role="radiogroup" aria-label="Para que é a conta">
                {PERFIS.map((p) => (
                  <button
                    key={p.valor}
                    type="button"
                    role="radio"
                    aria-checked={false}
                    className="lv-perfil"
                    onClick={() => setPerfil(p.valor)}
                  >
                    <strong>{p.titulo}</strong>
                    <span>{p.texto}</span>
                  </button>
                ))}
              </div>
              <p className="lv-rodape-form">
                Só quer um frete agora? <Link to="/pedir/enderecos">Peça sem criar conta</Link>: ela
                é pedida só no fim.
              </p>
            </>
          ) : (
            <>
              <h1>{PERFIS.find((p) => p.valor === perfil)?.titulo}</h1>
              <button
                type="button"
                className="lv-link-botao lv-voltar"
                onClick={() => setPerfil(null)}
              >
                ← Trocar o tipo de conta
              </button>
              <FormConta
                key={perfil}
                papel={perfil === 'motorista' ? 'motorista' : 'cliente'}
                tipoInicial={perfil === 'loja' ? 'loja' : 'pessoa'}
                aoEntrar={() => undefined}
              />
            </>
          )}
          <p className="lv-rodape-form">
            Já tem conta? <Link to="/entrar">Entrar</Link>
          </p>
        </div>
      </div>
    </LayoutPublico>
  )
}
