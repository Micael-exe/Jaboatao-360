import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { atualizar, converter, municipio } from '../atualizar-locais.mjs'
import { dentro, pontoDoObjeto } from './geometria.mjs'
import { anexarFotos, creditoDaPagina } from './fotos.mjs'

const quadrado = [[[0,0],[10,0],[10,10],[0,10],[0,0]]]
const geo = pontos => pontos.map(([lon,lat])=>({lon,lat}))
const restaurante = { type:'node', id:123, lat:-8.16775, lon:-34.91907, tags:{name:'Restaurante de teste',amenity:'restaurant'} }
const pagina = { title:'File:Local.jpg', imageinfo:[{mime:'image/jpeg', thumburl:'https://upload.wikimedia.org/teste.jpg',
  descriptionurl:'https://commons.wikimedia.org/wiki/File:Local.jpg', extmetadata:{
    Artist:{value:'<b>Fotógrafa</b>'}, LicenseShortName:{value:'CC BY-SA 4.0'},
    LicenseUrl:{value:'https://creativecommons.org/licenses/by-sa/4.0/'}
  }}] }

test('a edição distribuída tem pontos únicos dentro do município e créditos nas fotos', async () => {
  const dados = JSON.parse(await readFile(new URL('../../public/dados/locais-jaboatao.json',import.meta.url),'utf8'))
  assert.equal(dados.municipio,'2607901')
  assert.ok(dados.locais.length > 0)
  assert.equal(new Set(dados.locais.map(l=>l.id)).size,dados.locais.length)
  for (const l of dados.locais) {
    assert.match(l.id,/^(node|way|relation)\/[1-9]\d*$/)
    assert.ok(l.nome && l.tags.length && dentro([l.lng,l.lat],municipio), l.nome)
    assert.ok(l.foto, l.nome)
    if (l.credito.fonte === 'Seleção da equipe') assert.match(l.foto,/^\/dados\/fotos\/[a-z0-9-]+\.(jpg|png)$/)
    else assert.ok(l.credito.autor && l.credito.pagina, l.nome)
  }
})

test('filtra por limite, nome e categoria, deduplica pelo objeto e mantém o horário original', () => {
  const tags = {...restaurante.tags, opening_hours:'Mo-Fr 08:00-18:00'}
  const encontrados = converter([restaurante,{...restaurante,tags},
    {...restaurante,id:4,lon:-34.88,lat:-8.06},{...restaurante,id:5,lat:null},
    {...restaurante,id:6,tags:{name:'Rua de teste',highway:'tertiary'}},
    {...restaurante,id:7,tags:{amenity:'restaurant'}}])
  assert.deepEqual(encontrados.map(r=>r.local.id),['node/123'])
  assert.equal(encontrados[0].local.horario, tags.opening_hours)
  assert.deepEqual(encontrados[0].local.tags,['Restaurante'])
})

test('localiza um ponto dentro da área côncava e do município mesmo se o centro da caixa cair fora', () => {
  const anel = [[1,1],[12,1],[12,2],[2,2],[2,8],[1,8],[1,1]]
  const ponto = pontoDoObjeto({type:'way',geometry:geo(anel)},quadrado)
  assert.ok(dentro(ponto,[anel]) && dentro(ponto,quadrado))
  assert.deepEqual(pontoDoObjeto({type:'way',geometry:geo([[-1,2],[3,2],[12,2]])},quadrado),[3,2])
})

test('remonta multipolígono com segmentos invertidos, exclui furos e descarta relação incompleta', () => {
  const externo = [[1,1],[9,1],[9,9],[1,9],[1,1]], furo = [[2,2],[8,2],[8,8],[2,8],[2,2]]
  const via = (pts,role)=>({type:'way',role,geometry:geo(pts)})
  const obj = { type:'relation',tags:{type:'multipolygon'}, members:[
    via(externo.slice(0,3),'outer'),via(externo.slice(2).reverse(),'outer'),via(furo,'inner'),
  ]}
  const p = pontoDoObjeto(obj,quadrado)
  assert.ok(dentro(p,[externo]) && !dentro(p,[furo]))
  assert.equal(pontoDoObjeto({...obj,members:obj.members.slice(1)},quadrado),null)
})

test('exige crédito completo, foto e licença admitida', () => {
  assert.equal(creditoDaPagina(pagina).credito.autor,'Fotógrafa')
  for (const ajuste of [{mime:'image/svg+xml'}, {extmetadata:{}}, {descriptionurl:'https://example.org/imagem'}])
    assert.equal(creditoDaPagina({...pagina,imageinfo:[{...pagina.imageinfo[0],...ajuste}]}),null)
  assert.equal(creditoDaPagina({...pagina,title:'File:Logo da loja.jpg'}),null)
})

test('busca somente a foto do objeto, ignora marca e candidatos ambíguos e reaproveita o lote', async () => {
  const registros = [{wikidata:'Q1'},{wikidata:'Q2'},{'brand:wikidata':'Q1'},{wikimedia_commons:'File:Local.jpg'}]
    .map((tags,i)=>({tags,local:{id:'node/'+i,foto:null}}))
  const claim = value=>({rank:'normal',mainsnak:{datavalue:{value}}})
  const chamadas = []
  await anexarFotos(registros, async url => {
    chamadas.push(url)
    if (url.includes('wikidata.org')) return {entities:{
      Q1:{id:'Q1',claims:{P18:[claim('Local.jpg')]}},
      Q2:{id:'Q2',claims:{P18:[claim('Outro.jpg'),claim('Talvez.jpg')]}}
    }}
    return {query:{pages:[pagina]}}
  })
  assert.equal(chamadas.length,2)
  assert.deepEqual(registros.map(r=>Boolean(r.local.foto)),[true,false,false,true])
})

test('atualiza o JSON de modo atômico e preserva a edição anterior em caso de falha', async t => {
  const pasta = await mkdtemp(join(tmpdir(),'j360-locais-'))
  t.after(()=>rm(pasta,{recursive:true,force:true}))
  const destino = join(pasta,'locais.json')
  const obter = async (url,opcoes) => {
    assert.match(url,/overpass/)
    assert.match(opcoes.body.get('data'),/out geom;/)
    return {elements:[restaurante]}
  }
  assert.deepEqual(await atualizar({destino,obter}),{locais:1,comFoto:0,adicionados:1,removidos:0})
  const antes = await readFile(destino,'utf8')
  for (const falha of [
    async()=>({remark:'timeout',elements:[restaurante]}), async()=>({elements:[]}),
    async()=>{throw Error('sem rede')},
    async url=>url.includes('overpass')?{elements:[{...restaurante,tags:{...restaurante.tags,wikidata:'Q1'}}]}:{},
  ]) {
    await assert.rejects(atualizar({destino,obter:falha}))
    assert.equal(await readFile(destino,'utf8'),antes)
  }
  await writeFile(destino,JSON.stringify({locais:[{id:'node/1'},{id:'node/2'}]}))
  await assert.rejects(atualizar({destino,obter}),/25%/)
  assert.equal((await atualizar({destino,obter,aceitarReducao:true})).removidos,2)
  assert.deepEqual(await readdir(pasta),['locais.json'])
})
