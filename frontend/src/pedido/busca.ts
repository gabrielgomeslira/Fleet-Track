/** Raio da busca pelo tempo desde o pedido: 1 km, 2 km, 3 km e 5 km, a cada 30 segundos. */
export function raioDaBusca(criadoEm: string, agora = Date.now()): number {
  const segundos = Math.max(0, (agora - new Date(criadoEm).getTime()) / 1000)
  if (Number.isNaN(segundos)) return 1
  if (segundos < 30) return 1
  if (segundos < 60) return 2
  if (segundos < 90) return 3
  return 5
}
