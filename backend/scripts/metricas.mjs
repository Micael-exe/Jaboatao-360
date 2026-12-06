import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = fileURLToPath(new URL('../../', import.meta.url))
const pastaBackend = join(raiz, 'backend')
const lcov = await readFile(join(pastaBackend, 'coverage.lcov'), 'utf8')
const modulos = {}
for (const registro of lcov.trim().split('end_of_record')) {
  if (!registro.trim()) continue
  const campo = chave => registro.match(new RegExp('^'+chave+':(.+)$','m'))?.[1].trim()
  const nome = relative(raiz, resolve(pastaBackend, campo('SF'))).replaceAll('\\','/')
  modulos[nome] = { cobertas: Number(campo('LH')), total: Number(campo('LF')) }
}
const esperados = ['src/regras.mjs','frontend/src/mapa/planejar.js','frontend/src/mapa/horarios.js',
  'backend/verificar-email.mjs', ...['conexao','dados','api','migrar','paineis'].map(s=>'backend/banco/'+s+'.mjs')]
assert.deepEqual(Object.keys(modulos).sort(), esperados.sort(), 'Confira os arquivos incluídos na cobertura.')
const somar = campo => Object.values(modulos).reduce((s, v) => s+v[campo], 0)
const cobertas = somar('cobertas'), total = somar('total')
assert.ok(cobertas / total >= .70)
async function contar(pasta) {
  let n = 0
  for (const e of await readdir(pasta,{ withFileTypes:true })) {
    if (['dist','node_modules','scripts','test','assets'].includes(e.name) || e.name.startsWith('.')) continue
    const p = join(pasta,e.name)
    if (e.isDirectory()) n += await contar(p)
    else if (/\.(?:jsx?|mjs)$/.test(e.name) && !/\.test\.|^eslint\.config/.test(e.name)) {
      n += (await readFile(p,'utf8')).split(/\r?\n/).filter(l=>l.trim()).length
    }
  }
  return n
}
const linhas = (await Promise.all(['frontend/src','src','backend'].map(p=>contar(join(raiz,p))))).reduce((a,b)=>a+b,0)
const resultado = { modulos, cobertas, total, cobertura_pct: +(100*cobertas/total).toFixed(2), linhas_fisicas_nao_vazias: linhas }
if (process.env.BUGS_REGISTRADOS !== undefined) {
  const bugs = Number(process.env.BUGS_REGISTRADOS)
  assert.ok(Number.isInteger(bugs) && bugs >= 0)
  Object.assign(resultado,{ bugs_registrados: bugs, bugs_por_kloc: +(1000*bugs/linhas).toFixed(3) })
}
console.log(JSON.stringify(resultado,null,2))
