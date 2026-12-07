import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp,readFile,rm,writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { compilar, conferirImagens, conferirArquivo, gerar, selecao } from '../curar-locais.mjs'

test('o JSON publicado corresponde exatamente aos 23 locais autorizados', async () => {
  const lista = await gerar({conferir:true})
  assert.equal(lista.length,23)
  assert.equal(new Set(lista.map(l=>l.id)).size,23)
  assert.ok(lista.every(l=>l.foto && l.credito.fonte && l.tags.length === 1))
  assert.equal(lista.filter(l=>l.nome==='Shopping Guararapes').length,1)
  assert.deepEqual(lista.find(l=>l.nome==='Shopping Cell').tags,['Comércio'])
  assert.deepEqual(lista.find(l=>l.nome==='Galeria Acanto').tags,['Shopping'])
  assert.equal(lista.find(l=>l.nome==='Mercearia do Biu').horario,undefined)
  assert.match(lista.find(l=>l.nome==='Shopping Guararapes').horario,/Domingo, 12h às 21h/)
  assert.deepEqual(lista.find(l=>l.nome==='Shopping Guararapes').horarios[1], [['09:00','22:00']])
  assert.deepEqual(lista.find(l=>l.nome==='Multi Shopping Sul').horarios[0], [])
  assert.deepEqual(lista.find(l=>l.nome==='Feirinha de Candeias').horarios, {2:[['17:00','23:00']]})
  assert.ok(!lista.find(l=>l.nome==='The Garden Open Mall').horarios)
  const manuais = selecao.filter(l=>l.imagem.tipo === 'manual')
  assert.equal(manuais.length, 11)
  assert.equal(new Set(manuais.map(l=>l.imagem.arquivo)).size, manuais.length)
  for (const local of manuais) {
    const ficha = lista.find(l=>l.id === local.id)
    assert.equal(ficha.foto, '/dados/fotos/'+local.imagem.arquivo)
    assert.deepEqual(ficha.credito, {fonte:'Seleção da equipe'})
    assert.ok(!ficha.vistaAerea)
  }
  await conferirImagens(lista.filter(l=>l.foto.startsWith('/')))
})

test('o recorte de cada vista aérea acompanha o ponto correto e tem proporção 16:9', () => {
  for (const l of compilar(selecao).locais.filter(l=>l.vistaAerea)) {
    const u=new URL(l.foto), [o,s,e,n]=u.searchParams.get('bbox').split(',').map(Number)
    assert.ok(o<l.lng && s<l.lat && e>l.lng && n>l.lat)
    assert.ok(Math.abs((o+e)/2-l.lng)<1e-6 && Math.abs((s+n)/2-l.lat)<1e-6)
    assert.equal(u.searchParams.get('size'),'400,225')
    assert.equal(u.searchParams.get('f'),'image')
    assert.ok(!l.credito.urlLicenca)
  }
})

test('rejeita lojas extras, IDs repetidos, categorias desconhecidas e horários sem fonte', () => {
  assert.throws(()=>compilar([...selecao,{...selecao[0],id:'node/42'}]),/23 locais/)
  for (const alteracao of [{id:selecao[1].id},{tipo:'tipo-inexistente'},{lat:0},
       {atendimento:{texto:'8h às 22h'}},{imagem:{tipo:'aleatoria'}}]) {
    const copia=structuredClone(selecao)
    Object.assign(copia[0],alteracao)
    assert.throws(()=>compilar(copia))
  }
})

test('distingue recorte vazio, resposta HTML e imagem verdadeira; falha preserva o JSON', async t=>{
  const jpeg=await readFile(new URL('../../public/dados/fotos/way-549249466.jpg',import.meta.url))
  assert.doesNotThrow(()=>conferirArquivo(jpeg,true))
  const vazio=Buffer.alloc(2165)
  vazio[0]=255; vazio[1]=216; vazio[vazio.length-2]=255; vazio[vazio.length-1]=217
  assert.throws(()=>conferirArquivo(vazio,true))
  assert.throws(()=>conferirArquivo(Buffer.from('<html>erro</html>')))
  const avif=Buffer.alloc(800)
  avif.write('ftypavif',4)
  assert.doesNotThrow(()=>conferirArquivo(avif))
  assert.throws(()=>conferirArquivo(avif,true))
  await assert.rejects(conferirImagens([{nome:'Galeria de teste',foto:'https://example.com/recorte'}],
    async()=>new Response('<html/>')),/Galeria de teste/)
  const pasta=await mkdtemp(join(tmpdir(),'curadoria-'))
  t.after(()=>rm(pasta,{recursive:true,force:true}))
  const destino=join(pasta,'locais.json')
  await writeFile(destino,'edição anterior')
  await assert.rejects(gerar({destino,conferir:true}),/divergente/)
  await assert.rejects(gerar({destino,verificar:true,obter:async()=>new Response(null,{status:503})}),/503/)
  assert.equal(await readFile(destino,'utf8'),'edição anterior')
  await gerar({destino})
  await gerar({destino,conferir:true})
})
