import { randomUUID } from 'node:crypto'
import { readFile, rename, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dentro } from './locais/geometria.mjs'

const lerJSON = async url => JSON.parse(await readFile(url,'utf8'))
const base = new URL('../public/', import.meta.url)
const destinoPadrao = fileURLToPath(new URL('dados/locais-jaboatao.json', base))
const municipio = (await lerJSON(new URL('./locais/municipio.json', import.meta.url))).geometry.coordinates
export const selecao = await lerJSON(new URL('./locais/selecao-23.json', import.meta.url))
const tipos = new Map(Object.entries({
  praia:['Praia','Praia'], shopping:['Shopping','Shopping'], galeria:['Shopping','Galeria comercial'],
  'centro-empresarial':['Comércio','Centro empresarial'], mercearia:['Comércio','Mercearia'],
  mercadinho:['Comércio','Mercado de bairro'], eletronicos:['Comércio','Loja de eletrônicos'],
  feira:['Comércio','Feira'], restaurante:['Restaurante','Restaurante'], circo:['Cultura','Circo itinerante'],
  letreiro:['Cultura','Letreiro turístico'], praca:['Parque','Praça'], hotel:['Hospedagem','Hotel'], motel:['Hospedagem','Motel'],
}))

const esig = 'https://esigportal2.recife.pe.gov.br/image/rest/services/Planejamento/MDORTOFOTO2015_PE3D/ImageServer'
const esri = 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer'
const segura = s => typeof s === 'string' && s.startsWith('https://')

function imagem(local) {
  const img = local.imagem
  if (img?.tipo === 'manual') {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\.(?:jpg|png)$/.test(img.arquivo))
      throw Error('Nome de arquivo inválido: '+local.nome)
    return {foto:'/dados/fotos/'+img.arquivo, credito:{fonte:'Seleção da equipe'}}
  }
  if (img?.tipo === 'commons' || img?.tipo === 'divulgacao') {
    const {tipo, url, ...credito} = img
    if (!credito.autor || !segura(credito.pagina)) throw Error('Crédito incompleto: '+local.nome)
    if (tipo === 'commons') {
      if (!credito.licenca || !segura(credito.urlLicenca)) throw Error('Licença ausente: '+local.nome)
      return {foto:'/dados/fotos/'+local.id.replace('/','-')+'.jpg', credito:{...credito,fonte:'Wikimedia Commons'}}
    }
    if (!segura(url)) throw Error('Foto ausente: '+local.nome)
    return {foto:url,credito:{...credito,fonte:'Publicação original'}}
  }
  if (!['ortofoto','satelite'].includes(img?.tipo)) throw Error('Fonte visual desconhecida: '+local.nome)
  const regional = img.tipo === 'ortofoto'
  const dx = 0.00065, dy = dx * Math.cos(local.lat * Math.PI / 180) * 9 / 16
  const bbox = [local.lng-dx,local.lat-dy,local.lng+dx,local.lat+dy].map(n=>n.toFixed(7)).join(',')
  const params = new URLSearchParams({bbox,bboxSR:'4326',imageSR:'3857',size:'400,225',format:'jpg',f:'image'})
  const credito = regional
    ? {autor:'Governo de Pernambuco · levantamento de 2015', fonte:'PE3D', pagina:esig}
    : {autor:'Esri, Vantor, Earthstar Geographics e colaboradores GIS', fonte:'World Imagery', pagina:'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9'}
  return {foto:(regional ? esig+'/exportImage' : esri+'/export')+'?'+params, vistaAerea:true, credito}
}

export function compilar(selecionados) {
  if (selecionados.length !== 23) throw Error('A seleção precisa conter os 23 locais de referência.')
  const ids = new Set()
  const locais = selecionados.map(l=>{
    if (!/^(way|node|relation)\/[1-9]\d*$/.test(l.id) || ids.has(l.id)) throw Error('ID ausente ou duplicado: '+l.id)
    ids.add(l.id)
    if (!l.nome?.trim() || !Number.isFinite(l.lat) || !Number.isFinite(l.lng) || !dentro([l.lng,l.lat],municipio))
      throw Error('Nome ou posição inválida: '+l.id)
    if (!tipos.has(l.tipo)) throw Error('Tipo sem categoria: '+l.nome)
    const [tag,tipo] = tipos.get(l.tipo)
    const entrada = {id:l.id,nome:l.nome,lat:l.lat,lng:l.lng,tags:[tag],tipo,...imagem(l)}
    if (l.bairro) entrada.bairro = l.bairro
    if (l.atendimento) {
      const {texto,fonte} = l.atendimento
      if (!texto?.trim() || (fonte && !segura(fonte)) || (/\d/.test(texto) && !fonte))
        throw Error('Horário sem texto ou fonte: '+l.nome)
      entrada.horario = texto
      if (fonte) entrada.fonteHorario = fonte
      if (l.atendimento.semana) {
        const semana = l.atendimento.semana
        const hora = /^(?:[01]\d|2[0-3]):[0-5]\d$/
        if (!fonte || !Object.keys(semana).length || Object.entries(semana).some(([dia, turnos]) =>
          !/^[0-6]$/.test(dia) || !Array.isArray(turnos) || turnos.some(t =>
            !Array.isArray(t) || t.length !== 2 || !hora.test(t[0]) ||
            !(hora.test(t[1]) || t[1] === '24:00') || t[0] === t[1])))
          throw Error('Semana de atendimento inválida: '+l.nome)
        entrada.horarios = semana
      }
    }
    return entrada
  })
  return {municipio:'2607901',locais}
}

export function conferirArquivo(bytes, aerea = false) {
  // As três respostas pretas do mosaico regional eram JPEGs válidos de 2165 bytes.
  if (aerea && bytes.length < 3000) throw Error('Vista aérea sem cobertura suficiente.')
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes.at(-2) === 255 && bytes.at(-1) === 217
  // Algumas publicações exibem fotografias em AVIF ou WebP.
  const cabecalho = Buffer.from(bytes.subarray(0,32)).toString('latin1')
  const avif = cabecalho.slice(4,8) === 'ftyp' && /avif|avis/.test(cabecalho.slice(8))
  const webp = cabecalho.startsWith('RIFF') && cabecalho.slice(8,12) === 'WEBP'
  const png = Buffer.from(bytes.subarray(0,8)).toString('hex') === '89504e470d0a1a0a' &&
    Buffer.from(bytes.subarray(-12)).toString('hex') === '0000000049454e44ae426082'
  if (bytes.length < 512 || !(jpeg || (!aerea && (png || avif || webp))))
    throw Error('Imagem vazia, truncada ou formato inesperado.')
}

export async function conferirImagens(locais, obter = fetch) {
  const erros = []
  for (const l of locais) {
    try {
      let bytes
      if (l.foto.startsWith('/dados/fotos/')) bytes = await readFile(new URL(l.foto.slice(1),base))
      else {
        const resposta = await obter(l.foto,{signal:AbortSignal.timeout(25000)})
        if (!resposta.ok) throw Error('HTTP '+resposta.status)
        bytes = new Uint8Array(await resposta.arrayBuffer())
      }
      conferirArquivo(bytes, l.vistaAerea)
    } catch (erro) { erros.push(l.nome+': '+erro.message) }
  }
  if (erros.length) throw Error(erros.join('\n'))
}

export async function gerar({destino=destinoPadrao,selecionados=selecao,conferir=false,verificar=false,obter=fetch}={}) {
  const dados = compilar(selecionados)
  await conferirImagens(verificar ? dados.locais : dados.locais.filter(l=>l.foto.startsWith('/dados/fotos/')),obter)
  const texto = JSON.stringify(dados,null,2)+'\n'
  let antes
  try { antes = await readFile(destino,'utf8') } catch (erro) { if (erro.code !== 'ENOENT') throw erro }
  if (antes?.replaceAll('\r\n','\n') !== texto) {
    if (conferir) throw Error('Catálogo divergente. Execute npm run atualizar:locais em frontend/.')
    const tmp = destino+'.'+randomUUID()+'.tmp'
    try { await writeFile(tmp,texto,{flag:'wx'}); await rename(tmp,destino) }
    finally { await rm(tmp,{force:true}) }
  }
  return dados.locais
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const args = process.argv.slice(2)
    if (args.some(a=>!['--conferir','--verificar-imagens'].includes(a))) throw Error('Opção de curadoria desconhecida.')
    const lista = await gerar({conferir:args.includes('--conferir'),verificar:args.includes('--verificar-imagens')})
    const aereas = lista.filter(l=>l.vistaAerea).length
    console.log(lista.length+' locais · '+(lista.length-aereas)+' fotos · '+aereas+' vistas aéreas.')
  } catch (erro) { console.error(erro.message); process.exitCode=1 }
}
