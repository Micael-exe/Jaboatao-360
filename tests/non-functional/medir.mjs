import { performance } from 'node:perf_hooks'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { comApiIsolada } from '../integration/ambiente.mjs'

await comApiIsolada(async base => {
  if (process.argv.includes('--k6')) {
    const arquivo = fileURLToPath(new URL('./sessao.k6.js', import.meta.url))
    const codigo = await new Promise((resolve, reject) => {
      const proc = spawn('k6', ['run', '--env', 'BASE_URL=' + base, arquivo], { stdio: 'inherit' })
      proc.on('error', reject)
      proc.on('exit', resolve)
    })
    assert.equal(codigo, 0, 'Limiares ou execução do k6 falharam.')
    return
  }
  const tempos = []
  let falhas = 0
  async function visitante() {
    for (let i = 0; i < 25; i++) {
      const inicio = performance.now()
      const res = await fetch(base + '/api/sessao')
      if (res.status !== 200 || await res.text() !== 'null') falhas++
      tempos.push(performance.now() - inicio)
    }
  }
  await Promise.all(Array.from({ length: 4 }, visitante))
  tempos.sort((a, b) => a - b)
  const p95 = tempos[Math.ceil(tempos.length * .95) - 1]
  console.log(JSON.stringify({ ferramenta: 'Node.js', requisicoes: tempos.length, concorrencia: 4, falhas, p95_ms: +p95.toFixed(2) }))
  assert.equal(tempos.length, 100)
  assert.equal(falhas, 0)
  assert.ok(p95 < 250, 'p95 excedeu 250 ms')
})
