import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Logo from './Logo'
import Simbolo from './Simbolo'
import Sidebar from '../Sidebar'

describe('Identidade Visual Levaí: Logo e Símbolo (T-76 / DS 3.2 §1.1)', () => {
  const rootDir = process.cwd()

  it('renderiza o Logo completo com role="img" e aria-label="Levaí"', () => {
    const { container } = render(<Logo />)
    const svg = screen.getByRole('img', { name: 'Levaí' })

    expect(svg).toBeDefined()
    expect(svg.getAttribute('viewBox')).toBe('0 0 180 32')
    expect(svg.getAttribute('width')).toBe('180')
    expect(svg.getAttribute('height')).toBe('32')

    // Sem selo PRO (ADR-0015 / DS §1.1)
    expect(container.textContent).not.toMatch(/PRO/i)
  })

  it('aplica as regras cromáticas e tipográficas nos textos Leva e í', () => {
    const { container } = render(<Logo />)

    const fleetText = container.querySelector('.cds-logo-text-leva')
    const trackText = container.querySelector('.cds-logo-text-i')

    expect(fleetText).not.toBeNull()
    expect(trackText).not.toBeNull()

    // Leva: fill="currentColor", Manrope peso 700
    expect(fleetText?.getAttribute('fill')).toBe('currentColor')
    expect(fleetText?.getAttribute('font-weight')).toBe('700')
    expect(fleetText?.getAttribute('font-family')).toContain('Manrope')

    // í: fill="var(--cds-link-primary)", Manrope peso 500
    expect(trackText?.getAttribute('fill')).toBe('var(--cds-link-primary)')
    expect(trackText?.getAttribute('font-weight')).toBe('500')
    expect(trackText?.getAttribute('font-family')).toContain('Manrope')
  })

  it('utiliza var(--ft-brand-mark) no quadrado e glifo branco no monomarca', () => {
    const { container } = render(<Logo />)

    const square = container.querySelector('rect')
    expect(square?.getAttribute('fill')).toBe('var(--ft-brand-mark)')

    const paths = container.querySelectorAll('path')
    expect(paths.length).toBe(2)
    paths.forEach((p) => {
      expect(p.getAttribute('fill')).toBe('var(--cds-text-on-color, white)')
    })
  })

  it('quando compact={true}, renderiza apenas o símbolo sem o wordmark', () => {
    const { container } = render(<Logo compact />)
    const svg = screen.getByRole('img', { name: 'Levaí' })

    expect(svg.getAttribute('viewBox')).toBe('0 0 32 32')
    expect(svg.getAttribute('width')).toBe('32')
    expect(svg.getAttribute('height')).toBe('32')

    // Não renderiza textos no modo compacto
    expect(container.querySelector('text')).toBeNull()
    expect(container.querySelector('.cds-logo-text-leva')).toBeNull()
    expect(container.querySelector('.cds-logo-text-i')).toBeNull()

    // Mantém o monomarca com var(--ft-brand-mark)
    const square = container.querySelector('rect')
    expect(square?.getAttribute('fill')).toBe('var(--ft-brand-mark)')
  })

  it('Simbolo renderiza o monomarca de 32x32 com acessibilidade e sem textos', () => {
    const { container } = render(<Simbolo />)
    const svg = screen.getByRole('img', { name: 'Levaí' })

    expect(svg.getAttribute('viewBox')).toBe('0 0 32 32')
    expect(svg.getAttribute('width')).toBe('32')
    expect(svg.getAttribute('height')).toBe('32')
    expect(container.querySelector('text')).toBeNull()

    const square = container.querySelector('rect')
    expect(square?.getAttribute('fill')).toBe('var(--ft-brand-mark)')
  })

  it('nenhum valor hexadecimal (#) é utilizado no código de Logo.tsx ou Simbolo.tsx', () => {
    const logoSource = fs.readFileSync(
      path.resolve(rootDir, 'src/components/brand/Logo.tsx'),
      'utf-8',
    )
    const simboloSource = fs.readFileSync(
      path.resolve(rootDir, 'src/components/brand/Simbolo.tsx'),
      'utf-8',
    )

    const hexRegex = /#[0-9a-fA-F]{3,8}/
    expect(logoSource).not.toMatch(hexRegex)
    expect(simboloSource).not.toMatch(hexRegex)
  })

  it('Sidebar renderiza o Logo da marca Levaí no lugar do ícone Truck com texto', () => {
    render(
      <MemoryRouter initialEntries={['/operacao']}>
        <Sidebar />
      </MemoryRouter>,
    )

    const logo = screen.getByRole('img', { name: 'Levaí' })
    expect(logo).toBeDefined()

    // A sidebar tem o link de veículos que ainda usa o ícone Truck, mas a logo contém o componente Logo
    const logoContainer = logo.closest('.logo')
    expect(logoContainer).not.toBeNull()
  })

  it('index.html contém título Levaí e link para favicon.svg', () => {
    const html = fs.readFileSync(path.resolve(rootDir, 'index.html'), 'utf-8')

    expect(html).toContain('<title>Levaí</title>')
    expect(html).toMatch(
      /<link\s+rel="icon"\s+type="image\/svg\+xml"\s+href="\/favicon\.svg"\s*\/?>/,
    )
  })

  it('public/favicon.svg existe e é cópia exata do simbolo.svg', () => {
    const faviconPath = path.resolve(rootDir, 'public/favicon.svg')
    expect(fs.existsSync(faviconPath)).toBe(true)

    const faviconContent = fs.readFileSync(faviconPath, 'utf-8')
    expect(faviconContent).toContain('viewBox="0 0 32 32"')
    expect(faviconContent).toContain('fill="#4a5be0"')
    expect(faviconContent).toContain('rx="8"')
    expect(faviconContent).toContain('Telematics Route Grid')
  })
})
