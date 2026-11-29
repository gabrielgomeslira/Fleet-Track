import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { describe, it, expect } from 'vitest'

describe('Configuração de fontes (ADR-0006, ADR-0021)', () => {
  const rootDir = process.cwd()

  it('index.html não faz requisições a Google Fonts nem CDNs externos', () => {
    const htmlContent = fs.readFileSync(path.resolve(rootDir, 'index.html'), 'utf-8')

    expect(htmlContent).not.toContain('fonts.googleapis.com')
    expect(htmlContent).not.toContain('fonts.gstatic.com')
    expect(htmlContent).not.toContain('1.www.s81c.com')
    expect(htmlContent).not.toContain('IBMPlexSans')
  })

  it('fonts.scss declara Manrope variável local (200 a 800) e IBM Plex Mono 400 com swap', () => {
    const scssContent = fs.readFileSync(path.resolve(rootDir, 'src/styles/fonts.scss'), 'utf-8')

    expect(scssContent).toContain("font-family: 'Manrope Variable'")
    expect(scssContent).toContain('font-weight: 200 800')
    expect(scssContent).toContain(
      '@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2',
    )
    expect(scssContent).toContain("font-family: 'IBM Plex Mono'")
    expect(scssContent).toContain('IBMPlexMono-Regular-Latin1.woff2')
    expect(scssContent).toContain('font-display: swap')
    expect(scssContent).not.toContain('IBMPlexSans')
    expect(scssContent).not.toMatch(/url\(['"]?https?:/)
  })

  it('as licenças OFL da Manrope e da IBM Plex ficam em public/licenses', () => {
    const manrope = fs.readFileSync(
      path.resolve(rootDir, 'public/licenses/OFL-Manrope.txt'),
      'utf-8',
    )
    expect(manrope).toContain('SIL Open Font License, Version 1.1')
    expect(manrope).toContain('The Manrope Project Authors')

    const plex = fs.readFileSync(path.resolve(rootDir, 'public/licenses/OFL-IBM-Plex.txt'), 'utf-8')
    expect(plex).toContain('SIL OPEN FONT LICENSE Version 1.1')
  })

  it('ft-tokens.scss define as famílias e legacy-aliases.css aponta --font para elas', () => {
    const tokens = fs.readFileSync(path.resolve(rootDir, 'src/styles/ft-tokens.scss'), 'utf-8')
    expect(tokens).toMatch(/--ft-font-sans:\s*'Manrope Variable'/)
    expect(tokens).toMatch(/--ft-font-mono:\s*'IBM Plex Mono'/)

    const aliases = fs.readFileSync(path.resolve(rootDir, 'src/styles/legacy-aliases.css'), 'utf-8')
    expect(aliases).toMatch(/--font:\s*var\(--ft-font-sans\)/)
    expect(aliases).toContain('tabular-nums')
    expect(aliases).toMatch(/['"]tnum['"]/)
  })

  it('nenhum componente referencia IBM Plex Sans', () => {
    const arquivos = [
      'src/components/charts/ChartTooltip.tsx',
      'src/components/StatusChart.tsx',
      'src/components/DeliveryChart.tsx',
      'src/components/TelemetryPage.tsx',
      'src/components/FleetMap.tsx',
      'src/components/mapa/MarcadorVeiculo.ts',
      'src/components/brand/Logo.tsx',
      'src/styles/map-theme.scss',
    ]
    for (const rel of arquivos) {
      expect(fs.readFileSync(path.resolve(rootDir, rel), 'utf-8')).not.toContain('IBM Plex Sans')
    }
  })
})
