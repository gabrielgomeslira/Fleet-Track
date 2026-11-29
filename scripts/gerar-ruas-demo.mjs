#!/usr/bin/env node
/**
 * Gera backend/Demo/corredores-ruas.json: a geometria das estradas de cada corredor da demo, para que
 * a simulação e o trajeto desenhado sigam ruas reais em vez de ligar cidades em linha reta.
 *
 * Uso (à mão, com internet; nunca na CI):
 *   node scripts/gerar-ruas-demo.mjs
 *
 * Fonte: OSRM (projeto Open Source Routing Machine) sobre dados do OpenStreetMap. O servidor de
 * demonstração do OSRM aceita uso leve: um pedido por corredor, com 1,1 s entre pedidos. O arquivo
 * gerado deriva do OpenStreetMap e fica sob a ODbL 1.0 (© colaboradores do OpenStreetMap).
 *
 * Variáveis:
 *   OSRM_URL        servidor OSRM (padrão https://router.project-osrm.org)
 *   TOLERANCIA_M    tolerância da simplificação Douglas-Peucker, em metros (padrão 15)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

if (process.env.CI) {
  console.error("gerar-ruas-demo: recusado na CI. Rode à mão.");
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const ENTRADA = path.join(aqui, "..", "backend", "Demo", "corredores.json");
const SAIDA = path.join(aqui, "..", "backend", "Demo", "corredores-ruas.json");
const OSRM = (process.env.OSRM_URL || "https://router.project-osrm.org").replace(/\/$/, "");
const TOLERANCIA_M = Number(process.env.TOLERANCIA_M) > 0 ? Number(process.env.TOLERANCIA_M) : 15;

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Projeção local equiretangular, em metros, suficiente para simplificar trechos curtos. */
function paraMetros([lon, lat], lat0) {
  const k = (Math.PI / 180) * 6371000;
  return [lon * k * Math.cos((lat0 * Math.PI) / 180), lat * k];
}

function distanciaAoSegmento(p, a, b) {
  const [px, py] = p;
  const [ax, ay] = a;
  const [bx, by] = b;
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Douglas-Peucker iterativo (sem recursão profunda em rotas longas). */
function simplificar(coords, toleranciaM) {
  if (coords.length <= 2) return coords;
  const lat0 = coords.reduce((s, c) => s + c[1], 0) / coords.length;
  const m = coords.map((c) => paraMetros(c, lat0));
  const manter = new Uint8Array(coords.length);
  manter[0] = manter[coords.length - 1] = 1;
  const pilha = [[0, coords.length - 1]];
  while (pilha.length) {
    const [i, j] = pilha.pop();
    let maior = -1;
    let indice = -1;
    for (let k = i + 1; k < j; k++) {
      const d = distanciaAoSegmento(m[k], m[i], m[j]);
      if (d > maior) {
        maior = d;
        indice = k;
      }
    }
    if (maior > toleranciaM) {
      manter[indice] = 1;
      pilha.push([i, indice], [indice, j]);
    }
  }
  return coords.filter((_, k) => manter[k]);
}

const arredondar = ([lon, lat]) => [Number(lon.toFixed(5)), Number(lat.toFixed(5))];

async function rota(origem, destino) {
  const url = `${OSRM}/route/v1/driving/${origem.join(",")};${destino.join(",")}?overview=full&geometries=geojson&steps=false`;
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    const resposta = await fetch(url, { headers: { "User-Agent": "fleettrack-demo-generator" } });
    if (resposta.ok) {
      const corpo = await resposta.json();
      if (corpo.code === "Ok" && corpo.routes?.[0]?.geometry?.coordinates?.length >= 2) {
        return { coords: corpo.routes[0].geometry.coordinates, metros: corpo.routes[0].distance };
      }
      throw new Error(`OSRM respondeu ${corpo.code}`);
    }
    await esperar(2000 * tentativa);
  }
  throw new Error("OSRM indisponível depois de 3 tentativas");
}

const { corredores } = JSON.parse(fs.readFileSync(ENTRADA, "utf8"));
const rotas = {};
for (const c of corredores) {
  const pontos = c.rota.coordinates;
  const { coords, metros } = await rota(pontos[0], pontos[pontos.length - 1]);
  const simples = simplificar(coords, TOLERANCIA_M).map(arredondar);
  rotas[c.id] = simples;
  console.log(`${c.id}: ${coords.length} -> ${simples.length} pontos, ${(metros / 1000).toFixed(0)} km`);
  await esperar(1100);
}

const saida = {
  fonte: "OSRM sobre dados do OpenStreetMap",
  licenca: "ODbL-1.0",
  atribuicao: "© colaboradores do OpenStreetMap (https://www.openstreetmap.org/copyright)",
  geradoPor: "scripts/gerar-ruas-demo.mjs",
  rotas,
};
fs.writeFileSync(SAIDA, JSON.stringify(saida) + "\n");
console.log(`gravado ${path.relative(process.cwd(), SAIDA)} (${fs.statSync(SAIDA).size} bytes)`);
