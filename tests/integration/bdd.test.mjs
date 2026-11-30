import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { comApiIsolada } from './ambiente.mjs'

async function pedir(c, rota, method = 'GET', body) {
  const r = await fetch(c.base + '/api/' + rota, {
    method, headers: { 'Content-Type': 'application/json', Cookie: c.cookie || '' },
    ...(body && { body: JSON.stringify(body) }),
  })
  return { status: r.status, dados: await r.json(), cookie: r.headers.get('set-cookie')?.split(';')[0] }
}
async function cadastrar(c) {
  c.res = await pedir(c, 'cadastro', 'POST', c.form)
  assert.equal(c.res.status, 201)
  c.cookie = c.res.cookie
  assert.ok(c.cookie)
}
async function salvar(c, alteracoes) {
  const { contaId, revisao } = c.res.dados
  const r = await pedir(c, 'dados', 'PATCH', { contaId, revisao, alteracoes })
  assert.equal(r.status, 200)
}
const passos = {
  'Dado um visitante com endereço de teste entregável': c => assert.match(c.form.email, /@example\.test$/),
  'Quando envia um cadastro de turista': cadastrar,
  'Então recebe uma sessão da conta criada': async c => {
    const r = await pedir(c, 'sessao')
    assert.equal(r.dados.dados.conta.email, c.form.email)
  },
  'Dado um turista já cadastrado': cadastrar,
  'Quando tenta entrar com uma senha incorreta': async c => {
    c.res = await pedir(c, 'login', 'POST', { ...c.form, senha: 'Incorreta1!' })
  },
  'Então recebe 401 e nenhuma nova sessão': c => {
    assert.equal(c.res.status, 401)
    assert.equal(c.res.cookie, undefined)
  },
  'Quando salva duas paradas e entra de novo': async c => {
    c.paradas = ['a-2','a-1'].map((ref, i) => ({ ref, uid: 'p'+i, hora: '' }))
    await salvar(c, { roteiros: [{ id: 'r1', nome: 'Praias', data: '', paradas: c.paradas }] })
    assert.equal((await pedir(c, 'sair', 'POST', {})).status, 200)
    c.cookie = ''
    c.res = await pedir(c, 'login', 'POST', c.form)
    assert.equal(c.res.status, 200)
  },
  'Então recebe as mesmas paradas em ordem': c => assert.deepEqual(c.res.dados.dados.roteiros[0].paradas, c.paradas),
  'Quando favorita um comércio do catálogo': c => salvar(c, { favoritos_comercio: ['c-1'] }),
  'Então a conta contém aquele favorito': async c => {
    assert.deepEqual((await pedir(c, 'sessao')).dados.dados.favoritos_comercio, ['c-1'])
  },
  'Quando sai da conta': async c => assert.equal((await pedir(c, 'sair', 'POST', {})).status, 200),
  'Então o cookie anterior não permite consultar a conta': async c => {
    const r = await pedir(c, 'sessao')
    assert.equal(r.status, 200)
    assert.equal(r.dados, null)
  },
}

test('critérios de aceite em Gherkin', async t => comApiIsolada(async base => {
  const pasta = new URL('./features/', import.meta.url)
  const arquivos = (await readdir(pasta)).filter(f => f.endsWith('.feature')).sort()
  assert.ok(arquivos.length >= 5)
  for (const arquivo of arquivos) {
    const texto = await readFile(new URL(arquivo, pasta), 'utf8')
    const linhas = texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
    const inicio = linhas.findIndex(l => l.startsWith('Cenário:'))
    assert.ok(inicio >= 0, arquivo)
    await t.test(linhas[inicio], async () => {
      const c = { base, form: { email: randomUUID()+'@example.test', senha: 'Turista1!', categoria: 'turista', conta: { nome: 'Pessoa de teste', cidade: 'Recife' } } }
      const roteiro = linhas.slice(inicio + 1)
      assert.deepEqual(roteiro.map(l => l.split(' ')[0]), ['Dado','Quando','Então'])
      for (const linha of roteiro) {
        assert.equal(typeof passos[linha], 'function', 'Passo pendente: '+linha)
        await passos[linha](c)
      }
    })
  }
}))
