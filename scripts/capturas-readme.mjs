#!/usr/bin/env node
/**
 * Gera as imagens do README a partir do sistema rodando localmente (docker compose up, com
 * LEVAI_AMBIENTE=dev e FLEET_DEMO_MODE=true).
 *
 * Uso:
 *   cd frontend && npm run capturas
 *
 * Variáveis:
 *   CAPTURAS_URL            endereço do site (padrão http://127.0.0.1:3000)
 *   CAPTURAS_SAIDA          pasta das imagens (padrão <repo>/docs/images)
 *   CAPTURAS_NAVEGADOR      canal do Chromium (padrão "msedge"; use "chrome" se preferir)
 *   CAPTURAS_PLAYWRIGHT_DIR pasta com node_modules contendo playwright-core, se não estiver no projeto
 *   CAPTURAS_SENHA          senha das contas de teste (padrão levai-demo-2026)
 *
 * Cria um pedido de teste (cartão de teste do simulador) na conta cliente@demo.levai.
 * Nunca roda na CI.
 */
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

if (process.env.CI) {
  console.error('capturas-readme: recusado, a variável CI está definida. O script roda só à mão.')
  process.exit(1)
}

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const URL_BASE = (process.env.CAPTURAS_URL ?? 'http://127.0.0.1:3000').replace(/\/$/, '')
const SAIDA = process.env.CAPTURAS_SAIDA ?? path.join(raiz, 'docs', 'images')
const CANAL = process.env.CAPTURAS_NAVEGADOR ?? 'msedge'
const SENHA = process.env.CAPTURAS_SENHA ?? 'levai-demo-2026'
const DESKTOP = { width: 1440, height: 900 }
const CELULAR = { width: 390, height: 844 }

function carregarPlaywright() {
  const dirs = [process.env.CAPTURAS_PLAYWRIGHT_DIR, path.join(raiz, 'frontend')].filter(Boolean)
  for (const dir of dirs) {
    try {
      const exigir = createRequire(pathToFileURL(path.join(dir, 'package.json')))
      return exigir('playwright-core')
    } catch {
      // tenta a próxima pasta
    }
  }
  console.error('capturas-readme: playwright-core não encontrado. Defina CAPTURAS_PLAYWRIGHT_DIR.')
  process.exit(1)
}

/** Executa uma chamada da API dentro da página, com o cookie da sessão. */
function api(pagina, metodo, rota, corpo) {
  return pagina.evaluate(
    async ({ metodo, rota, corpo }) => {
      const r = await fetch(`/api/v1${rota}`, {
        method: metodo,
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'levai' },
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
      })
      const texto = await r.text()
      return { status: r.status, json: texto ? JSON.parse(texto) : null }
    },
    { metodo, rota, corpo },
  )
}

async function entrar(pagina, email) {
  await api(pagina, 'POST', '/auth/logout')
  const r = await api(pagina, 'POST', '/auth/login', { email, password: SENHA })
  if (r.status !== 200) throw new Error(`login de ${email} falhou (${r.status})`)
}

const endereco = (rua, numero, bairro, lat, lon) => ({
  cep: '01001000',
  street: rua,
  number: numero,
  complement: '',
  district: bairro,
  city: 'São Paulo',
  state: 'SP',
  latitude: lat,
  longitude: lon,
  placeType: 'casa',
  floor: 0,
  hasElevator: false,
  pinConfirmed: true,
})

const COLETA = endereco('Praça da Sé', '100', 'Sé', -23.5505, -46.634)
const ENTREGA = endereco('Avenida Paulista', '1578', 'Bela Vista', -23.5614, -46.6559)
const ITENS = [
  { slug: 'maquina_lavar', quantity: 1 },
  { slug: 'caixa_m', quantity: 3 },
]

async function cotar(pagina) {
  const r = await api(pagina, 'POST', '/quotes', {
    pickup: COLETA,
    dropoff: ENTREGA,
    items: ITENS,
    category: null,
    helper: false,
    fragile: false,
    declaredValueCents: 0,
  })
  if (r.status !== 201 || !r.json.result.accepted) throw new Error('cotação recusada')
  return r.json
}

async function capturar(pagina, nome, rolagem = 0) {
  await pagina.evaluate((y) => window.scrollTo(0, y), rolagem)
  await pagina.waitForTimeout(600)
  const arquivo = path.join(SAIDA, nome)
  await pagina.screenshot({ path: arquivo })
  console.log(`ok ${path.relative(raiz, arquivo)}`)
}

async function principal() {
  const { chromium } = carregarPlaywright()
  fs.mkdirSync(SAIDA, { recursive: true })
  const navegador = await chromium.launch({ channel: CANAL })
  const contexto = await navegador.newContext({
    viewport: DESKTOP,
    colorScheme: 'light',
    reducedMotion: 'reduce',
    locale: 'pt-BR',
  })
  const pagina = await contexto.newPage()

  try {
    // Site público
    await pagina.goto(`${URL_BASE}/`, { waitUntil: 'networkidle' })
    await capturar(pagina, 'home.png')
    await pagina.goto(`${URL_BASE}/motoristas`, { waitUntil: 'networkidle' })
    await capturar(pagina, 'motoristas.png')

    // Pedido: escolha do veículo com o preço, a partir de uma cotação real
    await entrar(pagina, 'cliente@demo.levai')
    const cotacao = await cotar(pagina)
    await pagina.evaluate(
      ({ cotacao, coleta, entrega, itens }) =>
        localStorage.setItem(
          'levai.pedido.v1',
          JSON.stringify({
            pickup: coleta,
            dropoff: entrega,
            items: itens,
            category: cotacao.result.categorySlug,
            helper: cotacao.result.helper,
            fragile: false,
            declaredValueCents: 0,
            quote: cotacao,
            busca: { pickup: '', dropoff: '' },
          }),
        ),
      { cotacao, coleta: COLETA, entrega: ENTREGA, itens: ITENS },
    )
    await pagina.goto(`${URL_BASE}/pedir/veiculo`, { waitUntil: 'networkidle' })
    await pagina.locator('.lv-preco-grande strong').waitFor()
    await capturar(pagina, 'pedido.png')

    // Espera do motorista: frete pago no cartão de teste, mapa da coleta
    const outra = await cotar(pagina)
    const frete = await pagina.evaluate(async ({ id, token }) => {
      const form = new FormData()
      const ano = new Date().getFullYear() + 2
      form.append(
        'data',
        JSON.stringify({
          quoteId: id,
          quoteToken: token,
          payment: {
            method: 'cartao',
            card: {
              number: '4111111111111111',
              holderName: 'CLIENTE DEMO',
              holderCpf: '52998224725',
              expMonth: 12,
              expYear: ano,
              cvv: '123',
            },
          },
        }),
      )
      const r = await fetch('/api/v1/freights', {
        method: 'POST',
        headers: { 'X-Requested-With': 'levai' },
        body: form,
      })
      return r.json()
    }, outra)
    await pagina.evaluate(() => localStorage.removeItem('levai.pedido.v1'))
    const esperarMapa = async (p) => {
      await p.goto(`${URL_BASE}/frete/${frete.id}`, { waitUntil: 'networkidle' })
      await p.waitForFunction(() => window.__mapaBusca?.loaded?.(), null, { timeout: 30_000 })
      await p.waitForTimeout(1500)
    }
    await esperarMapa(pagina)
    await capturar(pagina, 'espera.png')

    const celular = await contexto.newPage()
    await celular.setViewportSize(CELULAR)
    await esperarMapa(celular)
    await capturar(celular, 'espera-celular.png')
    await celular.close()

    // Painel de operação
    await entrar(pagina, 'operacao@demo.levai')
    await pagina.goto(`${URL_BASE}/operacao`, { waitUntil: 'networkidle' })
    await pagina.locator('.lv-painel-tabela').waitFor()
    await capturar(pagina, 'painel.png')
    await pagina.goto(`${URL_BASE}/operacao/motoristas`, { waitUntil: 'networkidle' })
    await pagina.locator('.fila-cartao, .fila-vazia').first().waitFor()
    await pagina.waitForFunction(() =>
      [...document.querySelectorAll('.fila-docs img')].every((i) => i.complete),
    )
    await capturar(pagina, 'painel-motoristas.png')
    await api(pagina, 'POST', '/auth/logout')
  } finally {
    await navegador.close()
  }
}

principal().catch((erro) => {
  console.error(`capturas-readme: ${erro.message}`)
  process.exit(1)
})
