// Coordenadas GeoJSON em [longitude, latitude]. O teste par/ímpar respeita os furos.
const mesmo = (a, b) => a[0] === b[0] && a[1] === b[1]
const valido = p => p && Number.isFinite(p.lat) && Math.abs(p.lat) <= 90 &&
  Number.isFinite(p.lon) && Math.abs(p.lon) <= 180

function cortes(aneis, y) {
  const xs = []
  for (const anel of aneis) {
    for (let i = 1; i < anel.length; i++) {
      const [a, b] = anel[i - 1], [c, d] = anel[i]
      if ((b > y) !== (d > y)) xs.push(a + (c - a) * (y - b) / (d - b))
    }
  }
  return xs.sort((a, b) => a - b)
}

export function dentro([x, y], aneis) {
  return cortes(aneis, y).filter(limite => limite > x).length % 2 === 1
}

function linha(geometria) {
  if (!geometria?.length || !geometria.every(valido)) return []
  return geometria.map(p => [p.lon, p.lat])
}

// Uma relação pode repartir cada contorno entre várias vias, até em sentidos opostos.
function fecharAneis(partes) {
  const aneis = []
  const restantes = [...partes]
  while (restantes.length) {
    const anel = [...restantes.pop()]
    if (anel.length < 2) return []
    while (!mesmo(anel[0], anel.at(-1))) {
      const fim = anel.at(-1)
      const i = restantes.findIndex(p => p.length && (mesmo(fim, p[0]) || mesmo(fim, p.at(-1))))
      if (i < 0) return []
      const [trecho] = restantes.splice(i, 1)
      const sentido = mesmo(fim, trecho[0]) ? trecho : [...trecho].reverse()
      for (const ponto of sentido.slice(1)) anel.push(ponto)
    }
    if (anel.length < 4) return []
    aneis.push(anel)
  }
  return aneis
}

// Escolhe o meio de uma faixa interna. Funciona também para áreas côncavas e ilhas.
function interior(aneis, municipio) {
  const ys = aneis.flat().map(p => p[1])
  const min = ys.reduce((a, b) => Math.min(a, b), Infinity)
  const max = ys.reduce((a, b) => Math.max(a, b), -Infinity)
  let melhor = null, largura = 0
  for (let n = 1; n < 16; n++) {
    const y = min + (max - min) * n / 16
    const local = cortes(aneis, y), cidade = cortes(municipio, y)
    for (let i = 0; i + 1 < local.length; i += 2) {
      for (let j = 0; j + 1 < cidade.length; j += 2) {
        const a = Math.max(local[i], cidade[j]), b = Math.min(local[i + 1], cidade[j + 1])
        if (b - a > largura) { largura = b - a; melhor = [(a + b) / 2, y] }
      }
    }
  }
  return melhor
}

export function pontoDoObjeto(obj, municipio) {
  if (obj.type === 'node') {
    const p = [obj.lon, obj.lat]
    return valido(obj) && dentro(p, municipio) ? p : null
  }
  if (obj.type === 'way') {
    const pontos = linha(obj.geometry)
    if (pontos.length < 2) return null
    if (mesmo(pontos[0], pontos.at(-1))) return interior([pontos], municipio)
    // Feições lineares como praias podem ter uma linha aberta.
    const internos = pontos.filter(p => dentro(p, municipio))
    return internos[Math.floor(internos.length / 2)] ?? null
  }
  if (obj.type !== 'relation' || obj.tags?.type !== 'multipolygon') return null
  const partes = (obj.members ?? []).filter(m => m.type === 'way' && ['', 'outer', 'inner'].includes(m.role))
  const aneis = fecharAneis(partes.map(m => linha(m.geometry)))
  return aneis.length ? interior(aneis, municipio) : null
}
