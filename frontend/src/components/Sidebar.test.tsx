import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import Sidebar from './Sidebar'

describe('Barra lateral do painel de operação', () => {
  it('leva às quatro telas do Levaí', () => {
    render(
      <MemoryRouter initialEntries={['/operacao']}>
        <Sidebar />
      </MemoryRouter>,
    )

    const destinos = {
      'Visão geral': '/operacao',
      Fretes: '/operacao/fretes',
      Motoristas: '/operacao/motoristas',
      Clientes: '/operacao/clientes',
    }
    for (const [nome, href] of Object.entries(destinos)) {
      expect(screen.getByRole('link', { name: nome }).getAttribute('href')).toBe(href)
    }
    expect(screen.queryByRole('link', { name: /telemetria|veículos|entregas/i })).toBeNull()
  })

  it('marca só o item da tela aberta', () => {
    render(
      <MemoryRouter initialEntries={['/operacao/fretes']}>
        <Sidebar />
      </MemoryRouter>,
    )

    const fretes = screen.getByRole('link', { name: 'Fretes' })
    const geral = screen.getByRole('link', { name: 'Visão geral' })
    expect(fretes.classList.contains('active')).toBe(true)
    expect(fretes.getAttribute('aria-current')).toBe('page')
    expect(geral.classList.contains('active')).toBe(false)
  })

  it('chama onNavigate, onSair e a troca de tema', async () => {
    const user = userEvent.setup()
    const aoNavegar = vi.fn()
    const aoSair = vi.fn()
    const aoTema = vi.fn()

    render(
      <MemoryRouter initialEntries={['/operacao']}>
        <Sidebar
          onNavigate={aoNavegar}
          onSair={aoSair}
          onAlternarTema={aoTema}
          tema="claro"
          nome="Ana"
        />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('link', { name: 'Clientes' }))
    await user.click(screen.getByRole('button', { name: /tema escuro/i }))
    await user.click(screen.getByRole('button', { name: 'Sair' }))

    expect(aoNavegar).toHaveBeenCalledTimes(1)
    expect(aoTema).toHaveBeenCalledTimes(1)
    expect(aoSair).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Ana')).toBeDefined()
  })
})
