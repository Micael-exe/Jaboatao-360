import { carregarMapa } from './locais-publicados'
import { CATEGORIAS } from './explorar-dados'

const faixasPorCategoria = {
  praia: ['06:00', '17:30'], natureza: ['06:00', '18:00'], cultura: ['09:00', '18:00'],
  gastronomia: ['11:00', '22:00'], shopping: ['09:00', '20:00'],
  comercio: ['08:00', '18:00'], hospedagem: ['08:00', '20:00'],
}

// The Garden publica a faixa, mas não informa em quais dias funciona.
const faixasPorLocal = { 'way/543604059': ['09:00', '19:00'] }
const faixasPorTipo = { 'Circo itinerante': ['16:00', '21:00'], Feira: ['17:00', '21:00'] }

export function prepararLocal(local) {
  const horarios = { ...local.horarios }
  const diasFicticios = []
  const faixa = faixasPorLocal[local.id] ?? faixasPorTipo[local.tipo] ??
    faixasPorCategoria[local.cat] ?? ['09:00', '17:00']
  for (let dia = 0; dia < 7; dia++) {
    if (horarios[dia] !== undefined) continue // [] indica fechamento confirmado.
    horarios[dia] = [faixa]
    diasFicticios.push(dia)
  }
  return { ...local, horarios, diasFicticios, duracaoMin: local.duracaoMin ?? 30 }
}

export async function carregarLocais(signal) {
  return (await carregarMapa(AbortSignal.any([signal, AbortSignal.timeout(15000)]))).map(prepararLocal)
}

export function categoriasPresentes(locais) {
  const presentes = new Set(locais.flatMap(l => l.cats))
  return Object.keys(CATEGORIAS).filter(cat => presentes.has(cat))
}

export function filtrarLocais(locais, respostas) {
  return locais.filter(l => l.cats.some(cat => respostas[cat] === 'sim') &&
    !l.cats.some(cat => respostas[cat] === 'nao'))
}

// O único destino do catálogo anterior com correspondência confirmada.
export function idAtual(ref) {
  return ref === 'a-2' ? 'way/549249466' : ref
}

export function horarioFicticio(local, data) {
  if (!local?.diasFicticios?.length) return false
  return data ? local.diasFicticios.includes(new Date(data+'T12:00:00Z').getUTCDay()) : true
}
