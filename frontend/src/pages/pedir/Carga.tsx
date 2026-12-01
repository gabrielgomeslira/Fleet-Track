import { useNavigate } from 'react-router-dom'
import { formatarCentavos } from '../../formatos'
import { usePedido } from '../../pedido/rascunho'
import { FormObrigatorio, ListaDeFaltas } from '../../components/publico/Obrigatorios'
import { useCatalogo } from '../../pedido/useCatalogo'
import type { CargoLine } from '../../types'
import Moldura from './Moldura'

const MAX_FOTOS = 3
const MAX_FOTO_BYTES = 5 * 1024 * 1024
const TIPOS_DE_FOTO = ['image/jpeg', 'image/png', 'image/webp']

export default function Carga() {
  const { rascunho, alterar, fotos, setFotos } = usePedido()
  const { catalogo, erro } = useCatalogo()
  const navegar = useNavigate()
  const maxDeclarado = catalogo?.pricing.declaredValueMaxCents ?? 0

  const quantidade = (slug: string) => rascunho.items.find((i) => i.slug === slug)?.quantity ?? 0

  // Mudar a carga invalida a cotação e a escolha de veículo.
  const trocarItens = (items: CargoLine[]) => alterar({ items, quote: null, category: null })

  const definir = (slug: string, q: number) => {
    const sem = rascunho.items.filter((i) => i.slug !== slug)
    if (q <= 0) {
      trocarItens(sem)
      if (slug === 'outro') setFotos([])
      return
    }
    const atual = rascunho.items.find((i) => i.slug === slug)
    trocarItens([...sem, { ...atual, slug, quantity: Math.min(q, 20) }])
  }

  const outro = rascunho.items.find((i) => i.slug === 'outro')
  const mudarOutro = (mudanca: Partial<CargoLine>) =>
    trocarItens(rascunho.items.map((i) => (i.slug === 'outro' ? { ...i, ...mudanca } : i)))

  const numero = (v: string) => {
    const n = Math.round(Number(v))
    return Number.isFinite(n) && n > 0 ? n : undefined
  }

  function aoEscolherFotos(lista: FileList | null) {
    if (!lista) return
    const validas = Array.from(lista).filter(
      (f) => TIPOS_DE_FOTO.includes(f.type) && f.size <= MAX_FOTO_BYTES,
    )
    setFotos([...fotos, ...validas].slice(0, MAX_FOTOS))
  }

  const itens = catalogo?.items ?? []

  return (
    <Moldura
      etapa={1}
      titulo="O que vai levar?"
      subtitulo="Escolha no catálogo: o Levaí já sabe o tamanho e o peso de cada item."
    >
      {erro && <p className="lv-erro">Não foi possível carregar o catálogo agora.</p>}
      <FormObrigatorio
        aoEnviar={() => navegar('/pedir/veiculo')}
        conferirExtra={() => {
          if (rascunho.items.length === 0) return ['escolher pelo menos um item']
          return outro && fotos.length === 0 ? ['uma foto do outro item'] : []
        }}
      >
        <ul className="lv-catalogo" aria-busy={!catalogo && !erro}>
          {!catalogo &&
            !erro &&
            Array.from({ length: 8 }).map((_, i) => (
              <li key={i} className="lv-esqueleto" aria-hidden="true" />
            ))}
          {itens.map((item) => {
            const q = quantidade(item.slug)
            return (
              <li key={item.slug} className={q > 0 ? 'ativo' : ''}>
                <div className="lv-catalogo-nome">
                  <strong>{item.isCustom ? 'Outro item' : item.name}</strong>
                  <small>
                    {item.isCustom
                      ? 'Fora da lista: informe medidas e mande foto'
                      : `${item.weightKg} kg · até ${(item.maxLengthCm / 100).toLocaleString('pt-BR')} m`}
                  </small>
                  <span className="lv-catalogo-tags">
                    {item.requiresHelper && <em>com ajudante</em>}
                    {item.mustStayUpright && <em>vai em pé</em>}
                    {item.fragile && <em>frágil</em>}
                  </span>
                </div>
                <div className="lv-contador" role="group" aria-label={`Quantidade de ${item.name}`}>
                  <button
                    type="button"
                    onClick={() => definir(item.slug, q - 1)}
                    disabled={q === 0}
                    aria-label={`Tirar um ${item.name}`}
                  >
                    −
                  </button>
                  <output aria-live="polite">{q}</output>
                  <button
                    type="button"
                    onClick={() => definir(item.slug, q + 1)}
                    disabled={q >= 20}
                    aria-label={`Pôr mais um ${item.name}`}
                  >
                    +
                  </button>
                </div>
              </li>
            )
          })}
        </ul>

        {outro && (
          <fieldset className="lv-outro">
            <legend>Sobre o outro item</legend>
            <label className="lv-campo" htmlFor="outro-desc">
              <span>O que é</span>
              <input
                id="outro-desc"
                required
                maxLength={120}
                placeholder="Ex.: bicicleta ergométrica"
                value={outro.description ?? ''}
                onChange={(e) => mudarOutro({ description: e.target.value })}
              />
            </label>
            <div className="lv-campos lv-campos--quatro">
              {(
                [
                  ['lengthCm', 'Comprimento (cm)'],
                  ['widthCm', 'Largura (cm)'],
                  ['heightCm', 'Altura (cm)'],
                  ['weightKg', 'Peso (kg)'],
                ] as const
              ).map(([campo, rotulo]) => (
                <label key={campo} className="lv-campo" htmlFor={`outro-${campo}`}>
                  <span>{rotulo}</span>
                  <input
                    id={`outro-${campo}`}
                    type="number"
                    min={1}
                    required
                    inputMode="numeric"
                    value={outro[campo] ?? ''}
                    onChange={(e) => mudarOutro({ [campo]: numero(e.target.value) })}
                  />
                </label>
              ))}
            </div>
            <div className="lv-fotos">
              <label
                className={`lv-botao lv-botao--contorno${fotos.length === 0 ? ' lv-pendente' : ''}`}
                htmlFor="outro-fotos"
              >
                Adicionar fotos ({fotos.length}/{MAX_FOTOS})
              </label>
              <input
                id="outro-fotos"
                className="lv-oculto"
                type="file"
                accept={TIPOS_DE_FOTO.join(',')}
                multiple
                disabled={fotos.length >= MAX_FOTOS}
                onChange={(e) => {
                  aoEscolherFotos(e.target.files)
                  e.target.value = ''
                }}
              />
              <ul>
                {fotos.map((f, i) => (
                  <li key={`${f.name}-${i}`}>
                    {f.name}
                    <button
                      type="button"
                      className="lv-link-botao"
                      onClick={() => setFotos(fotos.filter((_, j) => j !== i))}
                    >
                      remover
                    </button>
                  </li>
                ))}
              </ul>
              <small>
                JPEG, PNG ou WebP de até 5 MB. As fotos ajudam o motorista a se preparar.
              </small>
            </div>
          </fieldset>
        )}

        <div className="lv-campos lv-campos--extras">
          <label className="lv-marcar">
            <input
              type="checkbox"
              checked={rascunho.fragile}
              onChange={(e) => alterar({ fragile: e.target.checked, quote: null })}
            />
            Tem coisa frágil (o motorista leva com mais cuidado)
          </label>
          <label className="lv-campo" htmlFor="valor-declarado">
            <span>Valor declarado da carga (opcional)</span>
            <input
              id="valor-declarado"
              inputMode="numeric"
              placeholder="R$ 0"
              value={rascunho.declaredValueCents ? String(rascunho.declaredValueCents / 100) : ''}
              onChange={(e) => {
                const reais = Math.max(
                  0,
                  Math.round(Number(e.target.value.replace(/\D/g, '')) || 0),
                )
                alterar({
                  declaredValueCents: Math.min(reais * 100, maxDeclarado || reais * 100),
                  quote: null,
                })
              }}
            />
            {maxDeclarado > 0 && <small>Até {formatarCentavos(maxDeclarado)}.</small>}
          </label>
        </div>

        <div className="lv-etapa-acoes">
          <button
            type="button"
            className="lv-botao lv-botao--contorno"
            onClick={() => navegar('/pedir/enderecos')}
          >
            Voltar
          </button>
          <div className="lv-acoes-direita">
            <ListaDeFaltas />
            <button type="submit" className="lv-botao lv-botao--grande">
              Ver veículo e preço
            </button>
          </div>
        </div>
      </FormObrigatorio>
    </Moldura>
  )
}
