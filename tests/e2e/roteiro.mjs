import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { comApiIsolada } from '../integration/ambiente.mjs'

const frontend = fileURLToPath(new URL('../../frontend/', import.meta.url))
const resolver = createRequire(join(frontend,'package.json'))
const { preview } = await import(pathToFileURL(resolver.resolve('vite')).href)
const binario = [process.env.CHROME_BIN, '/usr/bin/google-chrome','/usr/bin/chromium',
  process.env['ProgramFiles(x86)'] && join(process.env['ProgramFiles(x86)'],'Microsoft/Edge/Application/msedge.exe')
].find(p => p && existsSync(p))
assert.ok(binario, 'Configure CHROME_BIN com o caminho do Chrome, Chromium ou Edge.')

await comApiIsolada(async api => {
  const teste = await readFile(new URL('./jornada.html', import.meta.url))
  const perfil = await mkdtemp(join(tmpdir(),'j360-e2e-'))
  let resolverResultado
  const resultado = new Promise(resolve => { resolverResultado = resolve })
  const servidor = await preview({
    root: frontend, configFile: false, logLevel: 'error',
    preview: { port: 0, host: '127.0.0.1', proxy: { '/api': { target: api, changeOrigin: false } } },
    plugins: [{ name:'jornada-local', configurePreviewServer(s) {
      s.middlewares.use(async (req,res,next) => {
        if (req.url === '/__jornada') { res.setHeader('Content-Type','text/html; charset=utf-8'); res.end(teste); return }
        if (req.method === 'POST' && req.url === '/__resultado') {
          let corpo = ''
          for await (const parte of req) corpo += parte
          resolverResultado(JSON.parse(corpo)); res.end(); return
        }
        next()
      })
    } }],
  })
  let timer, browser
  try {
    const porta = servidor.httpServer.address().port
    browser = spawn(binario,['--headless=new','--disable-gpu','--disable-extensions','--no-first-run',
      '--disable-background-networking','--disable-background-timer-throttling','--disable-renderer-backgrounding',
      '--user-data-dir='+perfil,'http://127.0.0.1:'+porta+'/__jornada'], { stdio:['ignore','ignore','inherit'],windowsHide:true })
    const r = await Promise.race([resultado, once(browser, 'exit').then(([code]) => { throw Error('Navegador encerrou: '+code) }),
      new Promise((_,reject) => { timer=setTimeout(() => reject(Error('Tempo limite da jornada')),90000) })])
    assert.ok(!r.erro, JSON.stringify(r))
    assert.deepEqual(r.etapas,['cadastro','foto e senha alteradas','roteiro salvo','logout','foto e tema recuperados','recuperação após login','atendimento e negócio'])
    assert.deepEqual(r.rotulos, { cadastro: 5, login: 2 })
    console.log('Campos com rótulo associado:', r.rotulos)
    console.log('CT-08 E2E aprovado:', r.etapas.join(' → '))
  } finally {
    clearTimeout(timer)
    if (browser && browser.exitCode === null) { const encerrado = once(browser,'exit'); browser.kill(); await encerrado }
    await servidor.close()
    await rm(perfil,{ recursive:true, force:true, maxRetries:5, retryDelay:200 }).catch(() => {})
  }
})
