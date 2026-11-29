import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import * as sass from 'sass-embedded'
import { getStatusConfig } from './status'
import StatusBadge from './components/StatusBadge'

describe('Fonte única de status e StatusBadge (T-79 / DS §4.1, H-21, H-22)', () => {
  const rootDir = process.cwd()
  const valoresContrato = [
    'em_rota',
    'parado',
    'manutencao',
    'pendente',
    'em_transito',
    'entregue',
    'cancelado',
    'ativa',
    'revogada',
  ]

  describe('Integridade do catálogo de status', () => {
    it.each(valoresContrato)(
      'o status "%s" tem rótulo, tagType e ícone definidos (Achado 6)',
      (status) => {
        const config = getStatusConfig(status)
        expect(config.label).toBeDefined()
        expect(typeof config.label).toBe('string')
        expect(config.label.trim().length).toBeGreaterThan(0)

        expect(config.tagType).toBeDefined()
        expect(typeof config.tagType).toBe('string')

        expect(config.icon).toBeDefined()
        expect(typeof config.icon).toBe('object')
      },
    )

    it('status recebem o tom do chip ORRERY: info, warning, danger, success ou neutral (ADR-0021)', () => {
      expect(getStatusConfig('em_rota').tone).toBe('info')
      expect(getStatusConfig('em_transito').tone).toBe('info')
      expect(getStatusConfig('parado').tone).toBe('warning')
      expect(getStatusConfig('manutencao').tone).toBe('danger')
      expect(getStatusConfig('cancelado').tone).toBe('danger')
      expect(getStatusConfig('entregue').tone).toBe('success')
      expect(getStatusConfig('pendente').tone).toBe('neutral')
      expect(getStatusConfig('desconhecido').tone).toBe('neutral')
      expect(getStatusConfig(null).tone).toBe('neutral')
    })

    it('status de veículos mapeiam cores semânticas para gráfico e mapa (DS §4.1)', () => {
      const emRota = getStatusConfig('em_rota')
      expect(emRota.chartColor).toBe('var(--ft-chart-enroute)')
      expect(emRota.mapMarkerColor).toBe('var(--ft-map-marker-enroute)')

      const parado = getStatusConfig('parado')
      expect(parado.chartColor).toBe('var(--ft-chart-stopped)')
      expect(parado.mapMarkerColor).toBe('var(--ft-map-marker-stopped)')

      const manutencao = getStatusConfig('manutencao')
      expect(manutencao.chartColor).toBe('var(--ft-chart-maintenance)')
      expect(manutencao.mapMarkerColor).toBe('var(--ft-map-marker-maintenance)')
    })

    it('status desconhecido não lança exceção e devolve rótulo cru com type="gray"', () => {
      expect(() => getStatusConfig('status_inexistente')).not.toThrow()
      const config = getStatusConfig('status_inexistente')
      expect(config.label).toBe('status_inexistente')
      expect(config.tagType).toBe('gray')
      expect(config.icon).toBeDefined()
    })

    it('protege contra colisão de propriedades herdadas do Object.prototype', () => {
      const protoKeys = ['toString', 'valueOf', 'constructor', '__proto__']
      for (const key of protoKeys) {
        expect(() => getStatusConfig(key)).not.toThrow()
        const config = getStatusConfig(key)
        expect(config.tagType).toBe('gray')
        expect(config.label).toBe(key)
        expect(typeof config.icon).toBe('object')
      }
    })

    it('trata valores nulos e vazios sem quebrar devolvendo rótulo amigável', () => {
      expect(() => getStatusConfig(null)).not.toThrow()
      expect(() => getStatusConfig('')).not.toThrow()
      expect(getStatusConfig(null).tagType).toBe('gray')
      expect(getStatusConfig('').tagType).toBe('gray')
      expect(getStatusConfig(null).label).toBe('Sem status')
      expect(getStatusConfig('').label).toBe('Sem status')
    })
  })

  describe('Componente StatusBadge (Carbon Tag + Ícone + Rótulo)', () => {
    it('renderiza o badge com o texto e classes Carbon para "em_rota"', () => {
      const { container } = render(React.createElement(StatusBadge, { status: 'em_rota' }))
      expect(screen.getByText('Em Rota')).toBeDefined()

      const tag = container.querySelector('.cds--tag')
      expect(tag).not.toBeNull()
      expect(tag?.classList.contains('cds--tag--cyan')).toBe(true)
      expect(tag?.classList.contains('cds--tag--sm')).toBe(true)

      // Validação no DOM: o ícone vetorial SVG deve estar visível e renderizado no DOM
      const svg = container.querySelector('svg')
      expect(svg).not.toBeNull()
    })

    it('renderiza o badge com o chip âmbar e ícone para "parado"', () => {
      const { container } = render(React.createElement(StatusBadge, { status: 'parado' }))
      expect(screen.getByText('Parado')).toBeDefined()

      const tag = container.querySelector('.cds--tag')
      expect(tag).not.toBeNull()
      expect(tag?.classList.contains('cds--tag--gray')).toBe(true)
      expect(tag?.classList.contains('ft-chip')).toBe(true)
      expect(tag?.classList.contains('ft-chip--warning')).toBe(true)

      const svg = container.querySelector('svg')
      expect(svg).not.toBeNull()
    })

    it('renderiza badge desconhecido sem quebrar, com rótulo cru e ícone', () => {
      const { container } = render(React.createElement(StatusBadge, { status: 'custom_status' }))
      expect(screen.getByText('custom_status')).toBeDefined()

      const tag = container.querySelector('.cds--tag')
      expect(tag).not.toBeNull()
      expect(tag?.classList.contains('cds--tag--gray')).toBe(true)

      const svg = container.querySelector('svg')
      expect(svg).not.toBeNull()
    })
  })

  describe('Estilos e tokens do Tag Carbon (Sass e CSS)', () => {
    it('carbon.scss inclui @use de tag do Carbon', () => {
      const carbonPath = path.resolve(rootDir, 'src/styles/carbon.scss')
      const content = fs.readFileSync(carbonPath, 'utf-8')
      expect(content).toMatch(/@use\s+['"]@carbon\/styles\/scss\/components\/tag['"]/)
    })

    it('overrides.scss desenha os chips em pílula com fundo e texto por tom (ADR-0021)', () => {
      const overridesPath = path.resolve(rootDir, 'src/styles/overrides.scss')
      const content = fs.readFileSync(overridesPath, 'utf-8')

      expect(content).toMatch(
        /\.cds--tag\.ft-chip\s*\{[^}]*border-radius:\s*var\(--ft-radius-pill\);/,
      )
      expect(content).toContain('$ft-chip-tons: info, warning, danger, success, neutral;')
      expect(content).toContain('var(--ft-chip-#{$tom}-bg)')
      expect(content).toContain('var(--ft-chip-#{$tom}-text)')
    })

    it('ft-tokens.scss define os chips de status e os marcadores nos dois temas', () => {
      const ftTokensPath = path.resolve(rootDir, 'src/styles/ft-tokens.scss')
      const content = fs.readFileSync(ftTokensPath, 'utf-8')

      // escuro
      expect(content).toContain('--ft-chip-warning-bg: #3a2c12')
      expect(content).toContain('--ft-chip-warning-text: #f0c27a')
      expect(content).toContain('--ft-map-marker-stopped: #e0a23a')

      // claro
      expect(content).toContain('--ft-chip-warning-bg: #fbf0df')
      expect(content).toContain('--ft-chip-warning-text: #8a5200')
      expect(content).toContain('--ft-map-marker-stopped: #b46a00')
    })

    it('compilação do Sass emite tokens do Tag nos temas escuro e claro (recolore com a tela aberta)', () => {
      const carbonPath = path.resolve(rootDir, 'src/styles/carbon.scss')
      const compiled = sass.compile(carbonPath, {
        loadPaths: [path.resolve(rootDir, 'node_modules')],
      })

      const css = compiled.css

      // Component tokens de Tag emitidos nos seletores de tema
      expect(css).toContain('--cds-tag-background-cyan')
      expect(css).toContain('--cds-tag-color-cyan')

      // Chip em pílula emitido (ADR-0021)
      expect(css).toMatch(/\.cds--tag\.ft-chip\s*\{[^}]*border-radius:\s*var\(--ft-radius-pill\)/)
    })
  })
})
