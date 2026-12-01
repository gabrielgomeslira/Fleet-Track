import { useEffect, useState } from 'react'
import { operacao } from '../../api'
import type { ClienteNaOperacao } from '../../types'

/** Clientes (pessoas e lojas), do mais novo para o mais antigo. */
export default function Clientes() {
  const [lista, setLista] = useState<ClienteNaOperacao[] | null>(null)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    operacao
      .clientes()
      .then(setLista)
      .catch(() => setErro(true))
  }, [])

  return (
    <>
      <header className="lv-painel-cabecalho">
        <h1>Clientes</h1>
        <p>Pessoas e lojas com conta no Levaí.</p>
      </header>
      {erro && (
        <p className="lv-painel-erro" role="alert">
          Não foi possível carregar os clientes.
        </p>
      )}
      <section className="lv-painel-cartao">
        {!lista && !erro && <div className="lv-painel-esqueleto" aria-hidden="true" />}
        {lista?.length === 0 && <p className="lv-painel-vazio">Nenhum cliente ainda.</p>}
        {lista && lista.length > 0 && (
          <div className="lv-painel-tabela-rolagem">
            <table className="lv-painel-tabela">
              <thead>
                <tr>
                  <th scope="col">Nome</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">E-mail</th>
                  <th scope="col">Celular</th>
                  <th scope="col" className="lv-num">
                    Fretes
                  </th>
                  <th scope="col">Desde</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((c) => (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td>
                      {c.kind === 'loja'
                        ? `Loja${c.companyName ? ` · ${c.companyName}` : ''}`
                        : 'Pessoa'}
                    </td>
                    <td>{c.email}</td>
                    <td>{c.phoneVerified ? 'Confirmado' : 'Não confirmado'}</td>
                    <td className="lv-num">{c.freights}</td>
                    <td>{new Date(c.createdAt).toLocaleDateString('pt-BR')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
