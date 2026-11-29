import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { describe, it, expect } from 'vitest'
import * as sass from 'sass-embedded'

const rootDir = process.cwd()
const ler = (rel: string) => fs.readFileSync(path.resolve(rootDir, rel), 'utf-8')

function luminancia(hex: string): number {
  const h = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((o) => {
    const v = parseInt(h.substring(o, o + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contraste(a: string, b: string): number {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

/** Lê um token --ft-* do bloco de tema em ft-tokens.scss */
function token(tema: 'dark' | 'light', nome: string): string {
  const scss = ler('src/styles/ft-tokens.scss')
  const inicio =
    tema === 'dark'
      ? scss.indexOf(":root,\n[data-theme='dark']")
      : scss.indexOf("[data-theme='light'] {")
  const bloco = scss.slice(inicio, scss.indexOf('\n}', inicio))
  const m = bloco.match(new RegExp(`${nome}:\\s*(#[0-9a-f]{6});`))
  if (!m) throw new Error(`token ${nome} ausente no tema ${tema}`)
  return m[1]
}

/** Lê uma chave do mapa Sass de tema Carbon em ft-tokens.scss */
function carbon(tema: 'dark' | 'light', chave: string): string {
  const scss = ler('src/styles/ft-tokens.scss')
  const nomeMapa = tema === 'dark' ? '$ft-orrery-dark:' : '$ft-orrery-light:'
  const inicio = scss.indexOf(nomeMapa)
  const bloco = scss.slice(inicio, scss.indexOf(');', inicio))
  const m = bloco.match(new RegExp(`\\n\\s*${chave}:\\s*(#[0-9a-f]{6}),`))
  if (!m) throw new Error(`chave ${chave} ausente em ${nomeMapa}`)
  return m[1]
}

describe('Identidade ORRERY (ADR-0021)', () => {
  it('ft-tokens.scss traz a paleta da marca e os mapas de tema Carbon', () => {
    const scss = ler('src/styles/ft-tokens.scss')

    for (const hex of ['#0a1020', '#1b2540', '#e9ecf2', '#b7c0d6', '#4a5be0']) {
      expect(scss).toContain(hex)
    }
    expect(scss).toContain('$ft-orrery-dark:')
    expect(scss).toContain('$ft-orrery-light:')
    expect(carbon('dark', 'background')).toBe('#0a1020')
    expect(carbon('light', 'background')).toBe('#eef1f6')
    expect(carbon('dark', 'button-primary')).toBe('#4a5be0')
    expect(carbon('light', 'button-primary')).toBe('#4a5be0')
    expect(scss).toMatch(/--ft-radius-lg:\s*20px/)
  })

  it('carbon.scss mescla os mapas ORRERY sobre g100 e g10', () => {
    const conteudo = ler('src/styles/carbon.scss')

    expect(conteudo).toContain('map.merge(themes.$g100, ft-tokens.$ft-orrery-dark)')
    expect(conteudo).toContain('map.merge(themes.$g10, ft-tokens.$ft-orrery-light)')
    expect(conteudo).toContain("@use './ft-tokens';")
    expect(conteudo).toContain("@use './overrides';")
  })

  it('a compilação do Sass gera os tokens Carbon da paleta nos dois temas', () => {
    const css = sass.compile(path.resolve(rootDir, 'src/styles/carbon.scss'), {
      loadPaths: [path.resolve(rootDir, 'node_modules')],
    }).css

    expect(css).toMatch(/--cds-background:\s*#0a1020/)
    expect(css).toMatch(/--cds-background:\s*#eef1f6/)
    expect(css).toMatch(/--cds-interactive:\s*#7d8bff/)
    expect(css).toMatch(/--cds-interactive:\s*#4a5be0/)
    expect(css).toMatch(/--cds-text-on-color:\s*#ffffff/)
    expect(css).toMatch(/\.cds--tag\.ft-chip--warning\s*\{[^}]*var\(--ft-chip-warning-bg\)/)
    // O teal anterior não sobra nos tokens de interação (a paleta Carbon segue tendo teal próprio)
    expect(css).not.toMatch(
      /--cds-(interactive|focus|link-primary|button-primary):\s*#(08bdba|007d79)/,
    )
  })

  it('nenhum arquivo de estilo ou componente guarda o teal nem o azul legado', () => {
    const arquivos = [
      'src/App.tsx',
      'src/components/DeliveriesPage.tsx',
      'src/components/DeliveryChart.tsx',
      'src/components/FleetMap.tsx',
      'src/components/Sidebar.tsx',
      'src/components/StatsCards.tsx',
      'src/components/StatusChart.tsx',
      'src/components/TelemetryPage.tsx',
      'src/components/VehiclesPage.tsx',
      'src/components/mapa/MarcadorVeiculo.ts',
      'src/components/mapa/estiloMapa.ts',
      'src/theme/useThemeTokens.ts',
      'src/styles/carbon.scss',
      'src/styles/ft-tokens.scss',
      'src/styles/global.css',
      'src/styles/legacy-aliases.css',
      'src/styles/map-theme.scss',
      'src/styles/overrides.scss',
      'public/favicon.svg',
    ]
    const proibidos = ['#08bdba', '#007d79', '#009d9a', ['#03', '53e9'].join(''), '#9aa0b0']
    for (const rel of arquivos) {
      const conteudo = ler(rel).toLowerCase()
      for (const hex of proibidos) {
        expect(conteudo, `${rel} contém ${hex}`).not.toContain(hex)
      }
    }
  })

  it('global.css usa os tokens de navegação no item ativo e no filtro ativo', () => {
    const css = ler('src/styles/global.css')

    expect(css).toMatch(/\.sidebar\s+a\.active\s+\.nav-icon\s*\{[^}]*var\(--ft-nav-active-bg\)/)
    expect(css).toMatch(/\.filter-btn\.active\s*\{[^}]*color:\s*var\(--ft-nav-active-text\);/)
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce/)
    expect(css).toMatch(/:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--cds-focus\)/)
  })

  it('StatsCards guarda o Signal para um único card de destaque', () => {
    const conteudo = ler('src/components/StatsCards.tsx')
    expect(conteudo.match(/destaque: true/g)).toHaveLength(1)
  })

  it('overrides.scss mantém texto do botão primário pelos tokens --ft-text-on-interactive', () => {
    const conteudo = ler('src/styles/overrides.scss')
    expect(conteudo).toMatch(
      /\.cds--btn--primary\s*\{[^}]*color:\s*var\(--ft-text-on-interactive\);/,
    )
    expect(conteudo).toMatch(/&:active\s*\{[^}]*color:\s*var\(--ft-text-on-interactive-active\);/)
  })

  describe('contraste WCAG 2.2 AA', () => {
    it('texto branco sobre Signal e seus estados de hover e active (>= 4,5:1)', () => {
      for (const tema of ['dark', 'light'] as const) {
        for (const chave of ['button-primary', 'button-primary-hover', 'button-primary-active']) {
          expect(contraste('#ffffff', carbon(tema, chave))).toBeGreaterThanOrEqual(4.5)
        }
      }
    })

    it('texto primário e secundário sobre fundo e cards (>= 4,5:1)', () => {
      for (const tema of ['dark', 'light'] as const) {
        for (const fundo of ['background', 'layer-01', 'layer-02']) {
          for (const texto of ['text-primary', 'text-secondary', 'text-helper']) {
            expect(
              contraste(carbon(tema, texto), carbon(tema, fundo)),
              `${tema}: ${texto} sobre ${fundo}`,
            ).toBeGreaterThanOrEqual(4.5)
          }
        }
      }
    })

    it('texto dos chips de status sobre o próprio fundo (>= 4,5:1)', () => {
      for (const tema of ['dark', 'light'] as const) {
        for (const tom of ['info', 'warning', 'danger', 'success', 'neutral']) {
          expect(
            contraste(token(tema, `--ft-chip-${tom}-text`), token(tema, `--ft-chip-${tom}-bg`)),
            `${tema}: chip ${tom}`,
          ).toBeGreaterThanOrEqual(4.5)
        }
      }
    })

    it('item ativo da navegação e foco visível (texto >= 4,5:1, foco >= 3:1)', () => {
      for (const tema of ['dark', 'light'] as const) {
        expect(
          contraste(token(tema, '--ft-nav-active-text'), token(tema, '--ft-nav-active-bg')),
        ).toBeGreaterThanOrEqual(4.5)
        expect(contraste(carbon(tema, 'focus'), carbon(tema, 'layer-01'))).toBeGreaterThanOrEqual(3)
        expect(contraste(carbon(tema, 'focus'), carbon(tema, 'background'))).toBeGreaterThanOrEqual(
          3,
        )
      }
    })

    it('cores de status dos gráficos e marcadores contra card e terreno (>= 3:1)', () => {
      for (const tema of ['dark', 'light'] as const) {
        const card = carbon(tema, 'layer-01')
        const terra = token(tema, '--ft-map-land')
        for (const nome of ['enroute', 'stopped', 'maintenance']) {
          expect(contraste(token(tema, `--ft-chart-${nome}`), card)).toBeGreaterThanOrEqual(3)
          expect(contraste(token(tema, `--ft-map-marker-${nome}`), terra)).toBeGreaterThanOrEqual(3)
        }
      }
    })
  })
})
