import test from 'node:test'
import { testarPaineis } from './paineis.mjs'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { Readable } from 'node:stream'
import { abrirPool } from '../../backend/banco/conexao.mjs'
import { migrar } from '../../backend/banco/migrar.mjs'
import { criarApi } from '../../backend/banco/api.mjs'

test('contas e migrações em um esquema MySQL isolado', async t => {
  assert.ok(process.env.DB_USER?.trim(),
    'Configure DB_USER em backend/.env.teste.local ou no ambiente. Use .env.teste.example como modelo e consulte a seção 20.7 de docs/DOCUMENTACAO.md.')
  const nome='j360_teste_'+randomUUID().replaceAll('-','')
  const admin=abrirPool({...process.env,DB_NAME:'information_schema'})
  const pool=abrirPool({...process.env,DB_NAME:nome})
  await admin.query('CREATE DATABASE '+nome+' CHARACTER SET utf8mb4 COLLATE utf8mb4_bin')
  t.after(async()=>{ await pool.end(); try { await admin.query('DROP DATABASE '+nome) } finally { await admin.end() } })
  const api=criarApi(pool, async email=>email==='recusado@example.com' ? 'invalido' : 'valido')
  async function chamar(method,url,corpo,cookie='',ip='local') {
    const req=Readable.from(corpo ? [Buffer.from(JSON.stringify(corpo))] : [])
    Object.assign(req,{method,url,headers:{cookie,'content-type':'application/json'},socket:{remoteAddress:ip}})
    const res={ status:0,headers:{},setHeader(k,v){this.headers[k]=v},writeHead(s){this.status=s},end(b){this.dados=JSON.parse(b)} }
    await api(req,res)
    return res
  }
  const cadastro={email:'ANA@example.com',senha:'Segredo1!',categoria:'turista',conta:{nome:'Ana',cidade:'Recife'}}
  let cookie, contaId
  const roteiro={id:'r1',nome:'Praias',data:'2026-11-25',paradas:[{uid:'p1',ref:'a-1',hora:'09:30'},{uid:'p2',ref:'museu-externo',nomeMapa:'Museu do passeio',hora:''}]}
  await t.test('campo novo recebe o padrão em uma conta anterior e a migração pode rodar novamente',async()=>{
    await migrar(pool,1)
    await pool.execute("INSERT INTO contas (id,email,senha_hash,nome,tipo) VALUES (?,?,?,?,?)",[randomUUID(),'antiga@example.com','amostra','Antiga','Turista'])
    await migrar(pool)
    await migrar(pool)
    const [[antiga]]=await pool.query("SELECT nome,avatar FROM contas WHERE email='antiga@example.com'")
    assert.deepEqual({...antiga},{nome:'Antiga',avatar:'espuma'})
  })
  await t.test('cadastro importa dados antigos atomicamente e não guarda senha ou token em claro',async()=>{
    const r=await chamar('POST','/api/cadastro',{...cadastro,legado:{email:cadastro.email,dados:{roteiros:[roteiro],rascunho:roteiro,favoritos_comercio:['c-1']}}})
    assert.equal(r.status,201,JSON.stringify(r.dados))
    assert.match(r.headers['Set-Cookie'],/HttpOnly/)
    cookie=r.headers['Set-Cookie'].split(';')[0]; contaId=r.dados.contaId
    assert.deepEqual(r.dados.dados.roteiros,[roteiro])
    assert.deepEqual(r.dados.dados.rascunho,roteiro)
    assert.equal(r.dados.dados.conta.avatar,'espuma')
    const [[u]]=await pool.execute('SELECT senha_hash FROM contas WHERE id=?',[contaId])
    assert.ok(!u.senha_hash.includes(cadastro.senha))
    const [[s]]=await pool.execute('SELECT token_hash FROM sessoes WHERE conta_id=?',[contaId])
    assert.notEqual(s.token_hash,cookie.split('=')[1])
  })
  await t.test('login rejeita senha incorreta e cadastro rejeita duplicata ou e-mail inválido',async()=>{
    assert.equal((await chamar('POST','/api/login',{...cadastro,senha:'Errada1!'})).status,401)
    assert.equal((await chamar('POST','/api/cadastro',cadastro)).status,409)
    assert.equal((await chamar('POST','/api/cadastro',{...cadastro,email:'recusado@example.com'})).status,422)
  })
  await t.test('preferências, visita, negócio e parada reordenada persistem após nova sessão',async()=>{
    const {dados}= (await chamar('GET','/api/sessao',null,cookie)).dados
    const conta={...dados.conta,avatar:'sol',tipoUsuario:'Empresa',negocio:'Hotel',ramo:'Hospedagem',cnpj:'11222333000181'}
    const mudancas={conta,preferencias:{...dados.preferencias,ritmo:'intenso',interesses:['cultura'],notificacoes:{roteiros:false,comercio:true,novidades:false}},
      visitas:[{id:'v1',atrativoId:'a-2',data:'2026-11-25',nota:'Primeira visita'}],roteiros:[{...roteiro,paradas:[...roteiro.paradas].reverse()}]}
    const r=await chamar('PATCH','/api/dados',{contaId,revisao:0,alteracoes:mudancas},cookie)
    assert.equal(r.status,200,JSON.stringify(r.dados))
    const login=await chamar('POST','/api/login',{...cadastro,categoria:'empresa'})
    assert.equal(login.status,200,JSON.stringify(login.dados))
    for (const k of ['visitas','preferencias','roteiros']) assert.deepEqual(login.dados.dados[k],mudancas[k])
    assert.equal(login.dados.dados.conta.negocio,'Hotel')
  })
  await t.test('uma revisão antiga e referências inválidas não sobrescrevem dados',async()=>{
    const antigas={contaId,revisao:0,alteracoes:{favoritos_comercio:[]}}
    assert.equal((await chamar('PATCH','/api/dados',antigas,cookie)).status,409)
    assert.equal((await chamar('PATCH','/api/dados',{...antigas,revisao:1,alteracoes:{visitas:[],favoritos_comercio:['desconhecido']}},cookie)).status,400)
    const {dados,revisao}=(await chamar('GET','/api/sessao',null,cookie)).dados
    assert.equal(revisao,1);assert.deepEqual(dados.favoritos_comercio,['c-1']);assert.equal(dados.visitas.length,1)
  })
  await t.test('rejeita mudanças de senha sem autenticação, confirmação da senha atual ou regra de cadastro', async () => {
    const alterar = (atual, nova, sessao) => chamar('PATCH', '/api/senha', { contaId, senhaAtual: atual, novaSenha: nova }, sessao)
    assert.equal((await alterar(cadastro.senha, 'OutraNova2!', '')).status, 401)
    assert.equal((await alterar('Incorreta1!', 'OutraNova2!', cookie)).status, 403)
    assert.equal((await alterar(cadastro.senha, 'fraca', cookie)).status, 400)
    assert.equal((await alterar(cadastro.senha, cadastro.senha, cookie)).status, 400)
    assert.equal((await chamar('POST', '/api/login', { ...cadastro, categoria: 'empresa' })).status, 200)
  })
  await t.test('recusa arquivos de foto inválidos antes de alterar a revisão', async () => {
    const gravar = fotoPerfil => chamar('PATCH', '/api/dados', { contaId, revisao: 1, alteracoes: { fotoPerfil } }, cookie)
    assert.equal((await gravar('data:image/svg+xml;base64,AAAA')).status, 400)
    assert.equal((await gravar('data:image/jpeg;base64,dGV4dG8=')).status, 400)
    assert.equal((await gravar('data:image/jpeg;base64,' + 'A'.repeat(240000))).status, 413)
  })
  await t.test('a segunda conta fica isolada; exclusões em cascata e logout são efetivos',async()=>{
    const b=await chamar('POST','/api/cadastro',{...cadastro,email:'bia@example.com'})
    assert.deepEqual(b.dados.dados.roteiros,[])
    assert.equal(b.dados.dados.fotoPerfil, null)
    const cookieB = b.headers['Set-Cookie'].split(';')[0]
    const salvarFoto = (fotoPerfil, revisao) => chamar('PATCH', '/api/dados', {
      contaId: b.dados.contaId, revisao, alteracoes: { fotoPerfil },
    }, cookieB)
    // JPEG preto de um pixel para verificar os bytes retornados pelo login.
    const foto = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD8qqKKKAP/2Q=='
    assert.equal((await salvarFoto(foto, 0)).status, 200)
    const loginB = await chamar('POST', '/api/login', { ...cadastro, email: 'bia@example.com' })
    assert.equal(loginB.dados.dados.fotoPerfil, foto)
    assert.equal((await chamar('GET', '/api/sessao', null, cookie)).dados.dados.fotoPerfil, null)
    assert.equal((await salvarFoto(null, 1)).status, 200)
    const [fotos] = await pool.execute('SELECT conta_id FROM fotos_perfil WHERE conta_id=?', [b.dados.contaId])
    assert.equal(fotos.length, 0)
    const patch={contaId,revisao:1,alteracoes:{roteiros:[]}}
    assert.equal((await chamar('PATCH','/api/dados',patch,b.headers['Set-Cookie'].split(';')[0])).status,409)
    assert.equal((await chamar('PATCH','/api/dados',patch,cookie)).status,200)
    const [p]=await pool.execute('SELECT uid FROM paradas WHERE conta_id=? AND roteiro_id=?',[contaId,'r1'])
    assert.equal(p.length,0)
    const anterior = (await chamar('GET', '/api/sessao', null, cookie)).dados
    const { avatar, ...perfilAntigo } = anterior.dados.conta
    assert.equal(avatar, 'sol')
    const salvarPerfil = (perfil) => chamar('PATCH', '/api/dados', {
      contaId, revisao: anterior.revisao, alteracoes: { conta: perfil },
    }, cookie)
    assert.equal((await salvarPerfil({ ...perfilAntigo, email: 'bia@example.com' })).status, 409)
    assert.equal((await salvarPerfil({ ...perfilAntigo, cidade: 'Olinda' })).status, 200)
    const atualizado = (await chamar('GET', '/api/sessao', null, cookie)).dados
    assert.equal(atualizado.revisao, anterior.revisao + 1)
    assert.equal(atualizado.dados.conta.avatar, 'sol')
    assert.equal(atualizado.dados.conta.cidade, 'Olinda')
    const login = senha => chamar('POST', '/api/login', { ...cadastro, categoria: 'empresa', senha })
    const outraSessao = (await login(cadastro.senha)).headers['Set-Cookie'].split(';')[0]
    const novaSenha = 'NovaPraia2!'
    assert.equal((await chamar('PATCH', '/api/senha', { contaId, senhaAtual: cadastro.senha, novaSenha }, cookie)).status, 200)
    assert.equal((await login(cadastro.senha)).status, 401)
    assert.equal((await login(novaSenha)).status, 200)
    assert.equal((await chamar('GET', '/api/sessao', null, outraSessao)).dados, null)
    assert.equal((await chamar('GET', '/api/sessao', null, cookie)).dados.contaId, contaId)
    await chamar('POST','/api/sair',{},cookie)
    assert.equal((await chamar('GET','/api/sessao',null,cookie)).dados,null)
    assert.equal((await chamar('PATCH','/api/dados',patch,cookie)).status,401)
  })
  await t.test('painéis comerciais, publicação e atendimento isolado entre contas', () => testarPaineis((metodo, url, corpo, cookie) => chamar(metodo, url, corpo, cookie, 'paineis')))
})
