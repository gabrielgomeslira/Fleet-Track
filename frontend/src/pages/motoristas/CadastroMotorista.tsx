import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ApiError, auth, motoristas } from '../../api'
import FormConta from '../../components/publico/FormConta'
import { cpfValido, mascararCpf, mascararPlaca, soDigitos } from '../../pedido/mascaras'
import { useCatalogo } from '../../pedido/useCatalogo'
import { temPapel, useAuth } from '../../sessao'
import type { DriverOnboarding, OnboardingOptions } from '../../types'
import LayoutPublico from '../LayoutPublico'
import { FormObrigatorio, ListaDeFaltas } from '../../components/publico/Obrigatorios'

const ETAPAS = ['Conta', 'Dados pessoais', 'CNH', 'Veículo', 'Pix', 'Revisão'] as const

const DOCUMENTOS: Record<string, string> = {
  cnh_frente: 'Frente da CNH',
  cnh_verso: 'Verso da CNH',
  crlv: 'CRLV do veículo',
  veiculo: 'Foto do veículo (de lado, com a placa)',
}

const PENDENCIA: Record<string, string> = {
  personal: 'Dados pessoais',
  license: 'Dados da CNH, com EAR',
  'license.category': 'A categoria da CNH não permite dirigir este veículo',
  'license.expiresOn': 'A CNH venceu',
  vehicle: 'Veículo',
  payout: 'Chave Pix',
  'documents.cnh_frente': 'Foto da frente da CNH',
  'documents.cnh_verso': 'Foto do verso da CNH',
  'documents.crlv': 'Foto do CRLV',
  'documents.veiculo': 'Foto do veículo',
}

/** Em qual etapa se resolve cada pendência que o servidor devolve. */
function etapaDaPendencia(p: string): number {
  if (p.startsWith('personal')) return 1
  if (p.startsWith('license') || p.startsWith('documents.cnh')) return 2
  if (p.startsWith('vehicle') || p === 'documents.crlv' || p === 'documents.veiculo') return 3
  if (p.startsWith('payout')) return 4
  return 5
}

function primeiraEtapaPendente(c: DriverOnboarding): number {
  return c.missing.length ? Math.min(...c.missing.map(etapaDaPendencia)) : 5
}

const SITUACAO: Record<string, { titulo: string; texto: string }> = {
  em_analise: {
    titulo: 'Cadastro em análise',
    texto:
      'Nossa equipe está conferindo seus dados e documentos. Você recebe a resposta aqui, em geral em até 2 dias úteis.',
  },
  aprovado: {
    titulo: 'Cadastro aprovado',
    texto: 'Tudo certo! Na sua área você fica online e começa a receber fretes perto de você.',
  },
  recusado: {
    titulo: 'Cadastro recusado',
    texto: 'Desta vez não foi possível aprovar o cadastro.',
  },
}

function Documento({
  tipo,
  enviado,
  aoEnviar,
}: {
  tipo: string
  enviado: boolean
  aoEnviar: (c: DriverOnboarding) => void
}) {
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function enviar(arquivo: File | undefined) {
    if (!arquivo) return
    setEnviando(true)
    setErro(null)
    try {
      aoEnviar(await motoristas.documento(tipo, arquivo))
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível enviar a foto.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className={`lv-documento${enviado ? ' lv-documento--ok' : ''}`}>
      <div>
        <strong>{DOCUMENTOS[tipo]}</strong>
        <small>{enviado ? 'Foto enviada' : 'JPEG, PNG ou WebP de até 5 MB'}</small>
        {erro && (
          <span className="lv-erro-campo" role="alert">
            {erro}
          </span>
        )}
      </div>
      <label className="lv-botao lv-botao--contorno" htmlFor={`doc-${tipo}`}>
        {enviando ? 'Enviando...' : enviado ? 'Trocar foto' : 'Enviar foto'}
      </label>
      <input
        id={`doc-${tipo}`}
        className="lv-oculto"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        disabled={enviando}
        onChange={(e) => {
          void enviar(e.target.files?.[0])
          e.target.value = ''
        }}
      />
    </div>
  )
}

/** Formulário de uma etapa com o tratamento de erro do servidor em um lugar só. */
function FormEtapa({
  children,
  aoSalvar,
  rotulo = 'Salvar e continuar',
  podePular,
  aoPular,
  aoVoltar,
}: {
  children: ReactNode
  aoSalvar: () => Promise<void>
  rotulo?: string
  podePular?: boolean
  aoPular?: () => void
  aoVoltar?: () => void
}) {
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function aoEnviar() {
    setErro(null)
    setSalvando(true)
    try {
      await aoSalvar()
    } catch (e) {
      if (e instanceof ApiError) {
        const campos = Object.values(e.fieldErrors).flat()
        setErro(campos.length ? campos.join(' ') : e.message)
      } else if (e instanceof Error && e.message) {
        setErro(e.message)
      } else {
        setErro('Não foi possível salvar agora.')
      }
    } finally {
      setSalvando(false)
    }
  }

  return (
    <FormObrigatorio className="lv-subform" aoEnviar={aoEnviar}>
      {children}
      {erro && (
        <p className="lv-erro" role="alert">
          {erro}
        </p>
      )}
      <div className="lv-etapa-acoes">
        {aoVoltar ? (
          <button type="button" className="lv-botao lv-botao--contorno" onClick={aoVoltar}>
            Voltar
          </button>
        ) : (
          <span />
        )}
        <div className="lv-acoes-direita">
          <ListaDeFaltas />
          {podePular && (
            <button type="button" className="lv-link-botao" onClick={aoPular}>
              Manter o que já salvei
            </button>
          )}
          <button type="submit" className="lv-botao lv-botao--grande" disabled={salvando}>
            {salvando ? 'Salvando...' : rotulo}
          </button>
        </div>
      </div>
    </FormObrigatorio>
  )
}

export default function CadastroMotorista() {
  const { usuario, carregando, atualizar } = useAuth()
  const { catalogo } = useCatalogo()
  const [opcoes, setOpcoes] = useState<OnboardingOptions | null>(null)
  const [cadastro, setCadastro] = useState<DriverOnboarding | null>(null)
  const [etapa, setEtapa] = useState(0)
  const [erro, setErro] = useState<string | null>(null)
  const ehMotorista = temPapel(usuario, 'motorista')

  // Campos das etapas (o servidor devolve CPF e CNH mascarados, então não dá para pré-preencher).
  const [cpf, setCpf] = useState('')
  const [nascimento, setNascimento] = useState('')
  const [cidade, setCidade] = useState('')
  const [cnh, setCnh] = useState({ number: '', category: 'B', expiresOn: '', hasEar: false })
  const [veiculo, setVeiculo] = useState({ category: 'carro', plate: '', model: '', year: '' })
  const [pix, setPix] = useState('')

  useEffect(() => {
    motoristas
      .opcoes()
      .then((o) => {
        setOpcoes(o)
        setCidade((c) => c || o.cities[0] || '')
      })
      .catch(() => setOpcoes(null))
  }, [])

  const carregar = useCallback(async () => {
    try {
      const c = await motoristas.cadastro()
      setCadastro(c)
      setEtapa(primeiraEtapaPendente(c))
      if (c.personal.birthDate) setNascimento(c.personal.birthDate)
      if (c.personal.city) setCidade(c.personal.city)
      if (c.license.category)
        setCnh((v) => ({
          ...v,
          category: c.license.category!,
          expiresOn: c.license.expiresOn ?? '',
          hasEar: c.license.hasEar,
        }))
      if (c.vehicle)
        setVeiculo({
          category: c.vehicle.category,
          plate: c.vehicle.plate,
          model: c.vehicle.model,
          year: c.vehicle.year ? String(c.vehicle.year) : '',
        })
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível abrir o cadastro.')
    }
  }, [])

  useEffect(() => {
    if (ehMotorista) void carregar()
  }, [ehMotorista, carregar])

  const aplicar = (c: DriverOnboarding, avancar = true) => {
    setCadastro(c)
    if (avancar) setEtapa((e) => Math.min(e + 1, 5))
  }
  const feita = (prefixo: string) =>
    !!cadastro && !cadastro.missing.some((m) => m.startsWith(prefixo))
  const temDoc = (tipo: string) => !!cadastro?.documents.some((d) => d.kind === tipo)
  const voltar = () => setEtapa((e) => Math.max(1, e - 1))
  const editavel =
    !cadastro || cadastro.status === 'rascunho' || cadastro.status === 'precisa_corrigir'

  async function somarMotorista() {
    setErro(null)
    try {
      atualizar(await auth.addDriverProfile())
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : 'Não foi possível ativar agora.')
    }
  }

  if (carregando) {
    return <div className="loading">Carregando...</div>
  }

  const situacao = cadastro && !editavel ? SITUACAO[cadastro.status] : null
  const anoAtual = new Date().getFullYear()

  return (
    <LayoutPublico>
      <div className="lv-pedido lv-pedido--motorista">
        <nav className="lv-progresso" aria-label="Etapas do cadastro">
          <ol>
            {ETAPAS.map((rotulo, i) => {
              const estado = situacao
                ? 'feita'
                : i < etapa
                  ? 'feita'
                  : i === etapa
                    ? 'atual'
                    : 'futura'
              return (
                <li key={rotulo} className={`lv-progresso-${estado}`}>
                  {ehMotorista && cadastro && editavel && i > 0 && i !== etapa ? (
                    <button type="button" onClick={() => setEtapa(i)}>
                      <span className="lv-progresso-num">{i + 1}</span>
                      <span className="lv-progresso-rotulo">{rotulo}</span>
                    </button>
                  ) : (
                    <span aria-current={i === etapa ? 'step' : undefined}>
                      <span className="lv-progresso-num">{i + 1}</span>
                      <span className="lv-progresso-rotulo">{rotulo}</span>
                    </span>
                  )}
                </li>
              )
            })}
          </ol>
        </nav>

        <section
          className="lv-etapa lv-etapa--larga"
          key={situacao ? 'situacao' : etapa}
          aria-labelledby="titulo-etapa"
        >
          {erro && (
            <p className="lv-erro" role="alert">
              {erro}
            </p>
          )}

          {!usuario && (
            <>
              <h1 id="titulo-etapa">Crie sua conta de motorista</h1>
              <p className="lv-etapa-sub">
                Já pede fretes no Levaí? Entre com a mesma conta: o perfil de motorista se soma a
                ela.
              </p>
              <FormConta papel="motorista" aoEntrar={() => undefined} />
            </>
          )}

          {usuario && !ehMotorista && (
            <div className="lv-subform">
              <h1 id="titulo-etapa">Some o perfil de motorista</h1>
              <p>
                Você já tem conta como cliente. Ative o perfil de motorista: continua um login só, e
                você pode pedir e fazer fretes.
              </p>
              <button type="button" className="lv-botao lv-botao--grande" onClick={somarMotorista}>
                Ativar perfil de motorista
              </button>
            </div>
          )}

          {ehMotorista && !cadastro && !erro && (
            <p className="lv-aviso">Carregando o cadastro...</p>
          )}

          {situacao && cadastro && (
            <div className={`lv-situacao-grande lv-situacao-grande--${cadastro.status}`}>
              <h1 id="titulo-etapa">{situacao.titulo}</h1>
              <p>{situacao.texto}</p>
              {cadastro.reviewNote && (
                <p className="lv-nota-operacao">Motivo: {cadastro.reviewNote}</p>
              )}
              <Link to="/motorista" className="lv-botao lv-botao--grande" viewTransition>
                Ir para minha área
              </Link>
            </div>
          )}

          {ehMotorista && cadastro && editavel && (
            <>
              {cadastro.status === 'precisa_corrigir' && cadastro.reviewNote && (
                <p className="lv-aviso-forte" role="status">
                  Nossa equipe pediu uma correção: {cadastro.reviewNote}
                </p>
              )}

              {etapa === 1 && (
                <FormEtapa
                  podePular={feita('personal')}
                  aoPular={() => setEtapa(2)}
                  aoSalvar={async () => {
                    if (!cpfValido(cpf)) throw new Error('Confira o CPF.')
                    aplicar(
                      await motoristas.dadosPessoais({
                        cpf: soDigitos(cpf),
                        birthDate: nascimento,
                        city: cidade,
                      }),
                    )
                  }}
                >
                  <h1 id="titulo-etapa">Seus dados</h1>
                  <p className="lv-etapa-sub">
                    {feita('personal')
                      ? `Já salvos (CPF ${cadastro.personal.cpf}). Preencha de novo só se quiser trocar.`
                      : `Para dirigir no Levaí é preciso ter ${opcoes?.minimumAge ?? 21} anos ou mais.`}
                  </p>
                  <div className="lv-campos lv-campos--tres">
                    <label className="lv-campo" htmlFor="mot-cpf">
                      <span>CPF</span>
                      <input
                        id="mot-cpf"
                        required
                        inputMode="numeric"
                        placeholder="000.000.000-00"
                        value={cpf}
                        onChange={(e) => setCpf(mascararCpf(e.target.value))}
                      />
                    </label>
                    <label className="lv-campo" htmlFor="mot-nascimento">
                      <span>Nascimento</span>
                      <input
                        id="mot-nascimento"
                        required
                        type="date"
                        value={nascimento}
                        onChange={(e) => setNascimento(e.target.value)}
                      />
                    </label>
                    <label className="lv-campo" htmlFor="mot-cidade">
                      <span>Cidade onde vai rodar</span>
                      <select
                        id="mot-cidade"
                        value={cidade}
                        onChange={(e) => setCidade(e.target.value)}
                      >
                        {(opcoes?.cities ?? [cidade]).map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                </FormEtapa>
              )}

              {etapa === 2 && (
                <FormEtapa
                  aoVoltar={voltar}
                  podePular={feita('license')}
                  aoPular={() => setEtapa(3)}
                  aoSalvar={async () => {
                    if (!temDoc('cnh_frente') || !temDoc('cnh_verso'))
                      throw new Error('Envie as fotos da frente e do verso da CNH.')
                    aplicar(await motoristas.cnh(cnh))
                  }}
                >
                  <h1 id="titulo-etapa">Sua CNH</h1>
                  <p className="lv-etapa-sub">
                    Precisa ter a observação EAR (exerce atividade remunerada). Categoria B ou acima
                    para carro, utilitário e van; C ou acima para caminhão.
                  </p>
                  <div className="lv-campos lv-campos--tres">
                    <label className="lv-campo" htmlFor="mot-cnh">
                      <span>Número da CNH</span>
                      <input
                        id="mot-cnh"
                        required
                        inputMode="numeric"
                        maxLength={11}
                        placeholder={cadastro.license.number ?? ''}
                        value={cnh.number}
                        onChange={(e) =>
                          setCnh({ ...cnh, number: soDigitos(e.target.value).slice(0, 11) })
                        }
                      />
                    </label>
                    <label className="lv-campo" htmlFor="mot-categoria">
                      <span>Categoria</span>
                      <select
                        id="mot-categoria"
                        value={cnh.category}
                        onChange={(e) => setCnh({ ...cnh, category: e.target.value })}
                      >
                        {(opcoes?.licenseCategories ?? ['B']).map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                    <label className="lv-campo" htmlFor="mot-validade">
                      <span>Validade</span>
                      <input
                        id="mot-validade"
                        required
                        type="date"
                        value={cnh.expiresOn}
                        onChange={(e) => setCnh({ ...cnh, expiresOn: e.target.value })}
                      />
                    </label>
                  </div>
                  <label className="lv-marcar">
                    <input
                      type="checkbox"
                      checked={cnh.hasEar}
                      onChange={(e) => setCnh({ ...cnh, hasEar: e.target.checked })}
                    />
                    Minha CNH tem a observação EAR
                  </label>
                  <div className="lv-documentos">
                    {['cnh_frente', 'cnh_verso'].map((t) => (
                      <Documento
                        key={t}
                        tipo={t}
                        enviado={temDoc(t)}
                        aoEnviar={(c) => aplicar(c, false)}
                      />
                    ))}
                  </div>
                </FormEtapa>
              )}

              {etapa === 3 && (
                <FormEtapa
                  aoVoltar={voltar}
                  podePular={feita('vehicle') && temDoc('crlv') && temDoc('veiculo')}
                  aoPular={() => setEtapa(4)}
                  aoSalvar={async () => {
                    if (!temDoc('crlv') || !temDoc('veiculo'))
                      throw new Error('Envie a foto do CRLV e a do veículo.')
                    aplicar(
                      await motoristas.veiculo({
                        category: veiculo.category,
                        plate: veiculo.plate,
                        model: veiculo.model,
                        year: Number(veiculo.year),
                      }),
                    )
                  }}
                >
                  <h1 id="titulo-etapa">Seu veículo</h1>
                  <p className="lv-etapa-sub">
                    Até {opcoes?.maxVehicleAgeYears ?? 15} anos de uso. A categoria define que
                    fretes você recebe.
                  </p>
                  <div className="lv-escolha" role="radiogroup" aria-label="Categoria do veículo">
                    {(catalogo?.categories ?? []).map((c) => (
                      <label key={c.slug} className={veiculo.category === c.slug ? 'ativo' : ''}>
                        <input
                          type="radio"
                          name="categoria-veiculo"
                          checked={veiculo.category === c.slug}
                          onChange={() => setVeiculo({ ...veiculo, category: c.slug })}
                        />
                        {c.name}
                      </label>
                    ))}
                  </div>
                  <div className="lv-campos lv-campos--tres">
                    <label className="lv-campo" htmlFor="mot-placa">
                      <span>Placa</span>
                      <input
                        id="mot-placa"
                        required
                        placeholder="ABC1D23"
                        value={veiculo.plate}
                        onChange={(e) =>
                          setVeiculo({ ...veiculo, plate: mascararPlaca(e.target.value) })
                        }
                      />
                    </label>
                    <label className="lv-campo" htmlFor="mot-modelo">
                      <span>Modelo</span>
                      <input
                        id="mot-modelo"
                        required
                        placeholder="Ex.: Fiat Fiorino"
                        maxLength={100}
                        value={veiculo.model}
                        onChange={(e) => setVeiculo({ ...veiculo, model: e.target.value })}
                      />
                    </label>
                    <label className="lv-campo" htmlFor="mot-ano">
                      <span>Ano</span>
                      <input
                        id="mot-ano"
                        required
                        type="number"
                        min={anoAtual - (opcoes?.maxVehicleAgeYears ?? 15)}
                        max={anoAtual + 1}
                        value={veiculo.year}
                        onChange={(e) => setVeiculo({ ...veiculo, year: e.target.value })}
                      />
                    </label>
                  </div>
                  <div className="lv-documentos">
                    {['crlv', 'veiculo'].map((t) => (
                      <Documento
                        key={t}
                        tipo={t}
                        enviado={temDoc(t)}
                        aoEnviar={(c) => aplicar(c, false)}
                      />
                    ))}
                  </div>
                </FormEtapa>
              )}

              {etapa === 4 && (
                <FormEtapa
                  aoVoltar={voltar}
                  podePular={feita('payout')}
                  aoPular={() => setEtapa(5)}
                  aoSalvar={async () => aplicar(await motoristas.repasse(soDigitos(pix)))}
                >
                  <h1 id="titulo-etapa">Para receber</h1>
                  <p className="lv-etapa-sub">
                    O repasse cai na chave Pix do seu CPF. Conta de outra pessoa não é aceita:
                    protege você e evita fraude.
                  </p>
                  <label className="lv-campo" htmlFor="mot-pix">
                    <span>Chave Pix (seu CPF)</span>
                    <input
                      id="mot-pix"
                      required
                      inputMode="numeric"
                      placeholder="000.000.000-00"
                      value={pix}
                      onChange={(e) => setPix(mascararCpf(e.target.value))}
                    />
                  </label>
                </FormEtapa>
              )}

              {etapa === 5 && (
                <FormEtapa
                  aoVoltar={voltar}
                  rotulo="Enviar para análise"
                  aoSalvar={async () => aplicar(await motoristas.enviar(), false)}
                >
                  <h1 id="titulo-etapa">Revise e envie</h1>
                  {cadastro.missing.length > 0 ? (
                    <>
                      <p className="lv-etapa-sub">Ainda falta:</p>
                      <ul className="lv-pendencias">
                        {cadastro.missing.map((m) => (
                          <li key={m}>
                            <button
                              type="button"
                              className="lv-link-botao"
                              onClick={() => setEtapa(etapaDaPendencia(m))}
                            >
                              {PENDENCIA[m] ?? m}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <p className="lv-etapa-sub">
                      Tudo preenchido. Nossa equipe confere e responde por aqui.
                    </p>
                  )}
                  <dl className="lv-revisao">
                    <div>
                      <dt>CPF</dt>
                      <dd>{cadastro.personal.cpf ?? '—'}</dd>
                    </div>
                    <div>
                      <dt>Cidade</dt>
                      <dd>{cadastro.personal.city ?? '—'}</dd>
                    </div>
                    <div>
                      <dt>CNH</dt>
                      <dd>
                        {cadastro.license.category ?? '—'}
                        {cadastro.license.hasEar ? ', com EAR' : ''}
                      </dd>
                    </div>
                    <div>
                      <dt>Veículo</dt>
                      <dd>
                        {cadastro.vehicle
                          ? `${cadastro.vehicle.model} · ${cadastro.vehicle.plate} · ${cadastro.vehicle.year ?? ''}`
                          : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt>Documentos</dt>
                      <dd>{cadastro.documents.length} de 4 fotos</dd>
                    </div>
                    <div>
                      <dt>Pix</dt>
                      <dd>{cadastro.payout.hasPixKey ? 'No seu CPF' : '—'}</dd>
                    </div>
                  </dl>
                </FormEtapa>
              )}
            </>
          )}
        </section>
      </div>
    </LayoutPublico>
  )
}
