import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ApiError, pedidos } from '../../api'
import { enderecoPronto, usePedido } from '../../pedido/rascunho'
import { FormObrigatorio, ListaDeFaltas } from '../../components/publico/Obrigatorios'
import { mascararCep, soDigitos } from '../../pedido/mascaras'
import type { Address, PlaceType } from '../../types'
import Moldura from './Moldura'

const MapaPino = lazy(() => import('../../components/publico/MapaPino'))

const TIPOS: { valor: PlaceType; rotulo: string }[] = [
  { valor: 'casa', rotulo: 'Casa' },
  { valor: 'predio', rotulo: 'Prédio' },
  { valor: 'loja', rotulo: 'Loja' },
  { valor: 'galpao', rotulo: 'Galpão' },
]

/** Um endereço (coleta ou entrega): CEP, rua, tipo de local e o pino conferido no mapa. */
function FormEndereco({
  qual,
  titulo,
  cor,
  endereco,
  buscaInicial,
  aoMudar,
}: {
  qual: 'pickup' | 'dropoff'
  titulo: string
  cor: string
  endereco: Address
  buscaInicial: string
  aoMudar: (a: Address) => void
}) {
  const [buscandoCep, setBuscandoCep] = useState(false)
  const [localizando, setLocalizando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const atual = useRef(endereco)
  atual.current = endereco
  const id = (campo: string) => `${qual}-${campo}`

  const mudar = (mudanca: Partial<Address>, mexeNoLugar = false) => {
    // Mudou rua, número ou cidade: o ponto antigo do mapa deixa de valer.
    const novo = { ...atual.current, ...mudanca }
    if (mexeNoLugar) {
      novo.latitude = null
      novo.longitude = null
      novo.pinConfirmed = false
    }
    atual.current = novo
    aoMudar(novo)
  }

  async function buscarCep(cep: string) {
    setBuscandoCep(true)
    setAviso(null)
    try {
      const r = await pedidos.cep(cep)
      mudar(
        {
          cep: mascararCep(r.cep),
          street: r.street || atual.current.street,
          district: r.district || atual.current.district,
          city: r.city,
          state: r.state,
        },
        true,
      )
    } catch (e) {
      setAviso(e instanceof ApiError ? e.message : 'Não foi possível consultar o CEP agora.')
    } finally {
      setBuscandoCep(false)
    }
  }

  // A calculadora da home pode ter trazido um CEP ou um nome de rua.
  const usouBusca = useRef(false)
  useEffect(() => {
    if (usouBusca.current || !buscaInicial.trim() || endereco.street) return
    usouBusca.current = true
    const digitos = soDigitos(buscaInicial)
    if (digitos.length === 8 && /^[\d\s.-]+$/.test(buscaInicial.trim())) {
      mudar({ cep: mascararCep(digitos) })
      void buscarCep(digitos)
    } else {
      mudar({ street: buscaInicial.trim() }, true)
    }
    // Só na primeira abertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function localizar() {
    const a = atual.current
    if (!a.street.trim() || !a.city.trim()) {
      setAviso('Preencha a rua e a cidade para achar o ponto.')
      return
    }
    setLocalizando(true)
    setAviso(null)
    try {
      const consulta = `${a.street}, ${a.number}${a.district ? ` - ${a.district}` : ''}, ${a.city} - ${a.state}`
      const r = await pedidos.buscarEndereco(consulta)
      mudar({ latitude: r.latitude, longitude: r.longitude, pinConfirmed: false })
    } catch (e) {
      setAviso(e instanceof ApiError ? e.message : 'Não foi possível achar o endereço agora.')
    } finally {
      setLocalizando(false)
    }
  }

  const pronto = enderecoPronto(endereco)

  return (
    <fieldset
      className={`lv-endereco${pronto ? ' lv-endereco--pronto' : ''}`}
      data-grupo={titulo.toLowerCase()}
    >
      <legend>
        <span className="lv-endereco-marca" style={{ background: cor }} aria-hidden="true" />
        {titulo}
        {pronto && <span className="lv-endereco-ok">Confirmado</span>}
      </legend>
      <div className="lv-campos lv-campos--cep">
        <label className="lv-campo" htmlFor={id('cep')}>
          <span>CEP</span>
          <input
            id={id('cep')}
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="00000-000"
            value={endereco.cep}
            onChange={(e) => {
              const cep = mascararCep(e.target.value)
              mudar({ cep })
              if (soDigitos(cep).length === 8) void buscarCep(soDigitos(cep))
            }}
          />
        </label>
        <p className="lv-campo-dica">
          {buscandoCep ? 'Buscando o CEP...' : 'Com o CEP, a rua e a cidade vêm sozinhas.'}
        </p>
      </div>
      <div className="lv-campos lv-campos--rua">
        <label className="lv-campo" htmlFor={id('street')}>
          <span>Rua</span>
          <input
            id={id('street')}
            autoComplete="address-line1"
            required
            value={endereco.street}
            onChange={(e) => mudar({ street: e.target.value }, true)}
          />
        </label>
        <label className="lv-campo" htmlFor={id('number')}>
          <span>Número</span>
          <input
            id={id('number')}
            inputMode="numeric"
            required
            value={endereco.number}
            onChange={(e) => mudar({ number: e.target.value }, true)}
          />
        </label>
      </div>
      <div className="lv-campos lv-campos--tres">
        <label className="lv-campo" htmlFor={id('complement')}>
          <span>Complemento</span>
          <input
            id={id('complement')}
            placeholder="Apto, bloco, fundos"
            value={endereco.complement}
            onChange={(e) => mudar({ complement: e.target.value })}
          />
        </label>
        <label className="lv-campo" htmlFor={id('district')}>
          <span>Bairro</span>
          <input
            id={id('district')}
            value={endereco.district}
            onChange={(e) => mudar({ district: e.target.value }, true)}
          />
        </label>
        <div className="lv-campos lv-campos--cidade">
          <label className="lv-campo" htmlFor={id('city')}>
            <span>Cidade</span>
            <input
              id={id('city')}
              autoComplete="address-level2"
              required
              value={endereco.city}
              onChange={(e) => mudar({ city: e.target.value }, true)}
            />
          </label>
          <label className="lv-campo" htmlFor={id('state')}>
            <span>UF</span>
            <input
              id={id('state')}
              maxLength={2}
              pattern="[A-Za-z]{2}"
              autoComplete="address-level1"
              required
              value={endereco.state}
              onChange={(e) => mudar({ state: e.target.value.toUpperCase() }, true)}
            />
          </label>
        </div>
      </div>
      <div
        className="lv-escolha"
        role="radiogroup"
        aria-label={`Tipo de local da ${titulo.toLowerCase()}`}
      >
        {TIPOS.map((t) => (
          <label key={t.valor} className={endereco.placeType === t.valor ? 'ativo' : ''}>
            <input
              type="radio"
              name={id('tipo')}
              value={t.valor}
              checked={endereco.placeType === t.valor}
              onChange={() => mudar({ placeType: t.valor })}
            />
            {t.rotulo}
          </label>
        ))}
      </div>
      {endereco.placeType === 'predio' && (
        <div className="lv-campos lv-campos--predio">
          <label className="lv-campo" htmlFor={id('floor')}>
            <span>Andar</span>
            <input
              id={id('floor')}
              type="number"
              min={0}
              max={60}
              value={endereco.floor}
              onChange={(e) =>
                mudar({ floor: Math.max(0, Math.min(60, Number(e.target.value) || 0)) })
              }
            />
          </label>
          <label className="lv-marcar">
            <input
              type="checkbox"
              checked={endereco.hasElevator}
              onChange={(e) => mudar({ hasElevator: e.target.checked })}
            />
            Tem elevador que cabe a carga
          </label>
        </div>
      )}
      {aviso && (
        <p className="lv-erro" role="alert">
          {aviso}
        </p>
      )}
      {endereco.latitude === null || endereco.longitude === null ? (
        <button
          type="button"
          className="lv-botao lv-botao--contorno lv-pendente"
          onClick={localizar}
          disabled={localizando}
        >
          {localizando ? 'Procurando...' : 'Achar no mapa'}
        </button>
      ) : (
        <div className={`lv-endereco-mapa${endereco.pinConfirmed ? '' : ' lv-pendente'}`}>
          <Suspense fallback={<div className="lv-mapa-pino-mapa lv-esqueleto" />}>
            <MapaPino
              latitude={endereco.latitude}
              longitude={endereco.longitude}
              cor={cor}
              aoMover={(latitude, longitude) => mudar({ latitude, longitude, pinConfirmed: false })}
            />
          </Suspense>
          {!endereco.pinConfirmed ? (
            <button
              type="button"
              className="lv-botao"
              onClick={() => mudar({ pinConfirmed: true })}
            >
              O ponto está certo
            </button>
          ) : (
            <p className="lv-ok">Ponto confirmado. Se mudar o pino, confirme de novo.</p>
          )}
        </div>
      )}
    </fieldset>
  )
}

export default function Enderecos() {
  const { rascunho, alterar } = usePedido()
  const navegar = useNavigate()

  // O que não é campo do formulário: achar o ponto no mapa e confirmá-lo.
  function pinosFaltando() {
    const faltas: string[] = []
    for (const [nome, a] of [
      ['coleta', rascunho.pickup],
      ['entrega', rascunho.dropoff],
    ] as const) {
      if (a.latitude === null) faltas.push(`achar o ponto da ${nome} no mapa`)
      else if (!a.pinConfirmed) faltas.push(`confirmar o ponto da ${nome}`)
    }
    return faltas
  }

  return (
    <Moldura
      etapa={0}
      titulo="De onde e para onde?"
      subtitulo="Comece pelo CEP. Depois confira o ponto exato no mapa: é para lá que o motorista vai."
    >
      <FormObrigatorio aoEnviar={() => navegar('/pedir/carga')} conferirExtra={pinosFaltando}>
        <div className="lv-enderecos">
          <FormEndereco
            qual="pickup"
            titulo="Coleta"
            cor="#4A5BE0"
            endereco={rascunho.pickup}
            buscaInicial={rascunho.busca.pickup}
            aoMudar={(pickup) => alterar({ pickup, quote: null })}
          />
          <FormEndereco
            qual="dropoff"
            titulo="Entrega"
            cor="#FF8A3D"
            endereco={rascunho.dropoff}
            buscaInicial={rascunho.busca.dropoff}
            aoMudar={(dropoff) => alterar({ dropoff, quote: null })}
          />
        </div>
        <div className="lv-etapa-acoes">
          <ListaDeFaltas />
          <button type="submit" className="lv-botao lv-botao--grande">
            Continuar para a carga
          </button>
        </div>
      </FormObrigatorio>
    </Moldura>
  )
}
