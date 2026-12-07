import { randomUUID } from 'node:crypto'
import { readFile, writeFile, rename, mkdir, rm } from 'node:fs/promises'
import { dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { setTimeout as esperar } from 'node:timers/promises'
import { pontoDoObjeto } from './locais/geometria.mjs'
import { anexarFotos } from './locais/fotos.mjs'

const limite = JSON.parse(await readFile(new URL('./locais/municipio.json', import.meta.url), 'utf8'))
export const municipio = limite.geometry.coordinates
const destinoPadrao = fileURLToPath(new URL('../public/dados/locais-jaboatao.json', import.meta.url))
const regras = [
  ['amenity', 'restaurant|fast_food|cafe|food_court', 'Restaurante'],
  ['amenity', 'bar|pub', 'Bar'], ['amenity','marketplace','Comércio'],
  ['amenity','theatre|arts_centre','Cultura'], ['natural','beach','Praia'],
  ['leisure','park|nature_reserve|garden','Parque'], ['tourism','museum','Museu'],
  ['tourism','hotel|guest_house|hostel|motel','Hospedagem'],
  ['tourism','attraction|gallery|viewpoint','Cultura'], ['shop','mall','Shopping'],
  ['shop','craft|art','Artesanato'], ['shop','supermarket|bakery|convenience|department_store|clothes|electronics','Comércio'],
  ['historic','monument|memorial|fort|ruins|archaeological_site','Cultura']
]

function consultaOverpass() {
  const xs = municipio[0].map(p => p[0]), ys = municipio[0].map(p => p[1])
  const caixa = [Math.min(...ys),Math.min(...xs),Math.max(...ys),Math.max(...xs)].join(',')
  const filtros = regras.map(([chave, tipos]) => 'nwr["name"]["' + chave + '"~"^(' + tipos + ')$"](' + caixa + ');')
  return '[out:json][timeout:90];(' + filtros.join('\n') + ');out geom;'
}

export async function consultar(url, opcoes = {}) {
  let erro
  for (let vez = 0; vez < 3; vez++) {
    let pausa = 1500 * (vez + 1)
    try {
      const r = await fetch(url, { ...opcoes, headers:{'User-Agent':'Jaboatao360/1.0 (https://github.com/Micael-exe/Jaboatao-360)', ...opcoes.headers},
        signal:AbortSignal.timeout(110000) })
      if (!r.ok) {
        const falha = new Error('HTTP ' + r.status + ' em ' + new URL(url).hostname)
        falha.definitiva = r.status !== 429 && r.status < 500
        const depois = r.headers.get('retry-after')
        if (depois) {
          const ms = /^\d+$/.test(depois) ? Number(depois) * 1000 : Date.parse(depois) - Date.now()
          if (ms > 60000) falha.definitiva = true
          if (Number.isFinite(ms)) pausa = Math.max(pausa, ms)
        }
        throw falha
      }
      const dados = await r.json()
      if (dados.error || dados.remark) throw new Error('O provedor retornou erro ou resultado parcial.')
      return dados
    } catch (e) {
      erro = e
      if (e.definitiva || vez === 2) throw e
      await esperar(pausa)
    }
  }
  throw erro
}

export function converter(elementos) {
  const locais = new Map()
  for (const obj of elementos) {
    const tags = obj.tags ?? {}, nome = tags.name?.trim()
    if (!nome || !Number.isSafeInteger(obj.id) || obj.id <= 0) continue
    const categorias = regras.filter(([chave,tipos]) => tipos.split('|').includes(tags[chave])).map(r => r[2])
    if (!categorias.length) continue
    const ponto = pontoDoObjeto(obj, municipio)
    if (!ponto) continue
    const id = obj.type + '/' + obj.id
    const local = { id, nome, tags:[...new Set(categorias)], lat:ponto[1], lng:ponto[0], foto:null }
    if (tags['addr:suburb']) local.bairro = tags['addr:suburb']
    if (tags.opening_hours) local.horario = tags.opening_hours
    locais.set(id, { local, tags })
  }
  return [...locais.values()].sort((a,b) => a.local.id < b.local.id ? -1 : 1)
}

export async function atualizar({ destino = destinoPadrao, obter = consultar, aceitarReducao = false } = {}) {
  let antes = []
  try { antes = JSON.parse(await readFile(destino,'utf8')).locais }
  catch (e) { if (e.code !== 'ENOENT') throw e }
  const dados = await obter('https://overpass-api.de/api/interpreter', {
    method:'POST', body:new URLSearchParams({data:consultaOverpass()}) })
  if (!Array.isArray(dados.elements) || dados.remark) throw new Error('Resposta incompleta da Overpass.')
  const registros = converter(dados.elements)
  if (!registros.length) throw new Error('Nenhum local válido. Catálogo anterior preservado.')
  if (!aceitarReducao && registros.length < antes.length * 0.75)
    throw new Error('A lista diminuiu mais de 25%. Confira a fonte antes de aceitar a redução.')
  await anexarFotos(registros, obter)
  const locais = registros.map(r => r.local)
  const ids = new Set(locais.map(l => l.id)), anteriores = new Set(antes.map(l => l.id))
  const relatorio = { locais:locais.length, comFoto:locais.filter(l => l.foto).length,
    adicionados:locais.filter(l => !anteriores.has(l.id)).length, removidos:antes.filter(l => !ids.has(l.id)).length }
  const conteudo = JSON.stringify({ municipio:'2607901', locais }, null, 2) + '\n'
  await mkdir(dirname(destino), {recursive:true})
  const tmp = destino + '.' + randomUUID() + '.tmp'
  try { await writeFile(tmp,conteudo,{flag:'wx'}); await rename(tmp,destino) }
  finally { await rm(tmp,{force:true}) }
  return relatorio
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { console.log(await atualizar({ aceitarReducao:process.argv.includes('--aceitar-reducao') })) }
  catch (e) { console.error('Atualização cancelada:', e.message); process.exitCode = 1 }
}
