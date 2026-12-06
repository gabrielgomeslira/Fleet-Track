import { describe, it, expect, vi, afterEach } from 'vitest'
import { ApiError, auth } from './api'

function resposta(status: number, corpo: unknown) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  })
}

afterEach(() => vi.unstubAllGlobals())

describe('Mensagens de erro da API', () => {
  it('código errado mostra o erro do campo, não o título genérico em inglês', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        resposta(400, {
          title: 'One or more validation errors occurred.',
          status: 400,
          errors: { code: ['Código incorreto. Restam 2 tentativa(s).'] },
        }),
      ),
    )

    const erro = await auth.verifyPhoneCode('000000').catch((e) => e)

    expect(erro).toBeInstanceOf(ApiError)
    expect(erro.message).toBe('Código incorreto. Restam 2 tentativa(s).')
    expect(erro.fieldErrors.code).toHaveLength(1)
  })

  it('o detail do servidor tem preferência e 400 sem detalhe vira texto em português', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          resposta(410, { title: 'Gone', detail: 'Código expirado. Peça um novo.' }),
        )
        .mockResolvedValueOnce(resposta(400, { title: 'One or more validation errors occurred.' })),
    )

    const expirado = await auth.verifyPhoneCode('123456').catch((e) => e)
    const generico = await auth.verifyPhoneCode('123456').catch((e) => e)

    expect(expirado.message).toBe('Código expirado. Peça um novo.')
    expect(generico.message).toBe('Confira os dados e tente de novo.')
  })
})
