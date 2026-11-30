import { createServer } from 'node:http'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { abrirPool } from '../../backend/banco/conexao.mjs'
import { migrar } from '../../backend/banco/migrar.mjs'
import { criarApi } from '../../backend/banco/api.mjs'

// Apenas a verificação externa de entregabilidade recebe uma resposta controlada.
export async function comApiIsolada(executar) {
  const nome = 'j360_teste_' + randomUUID().replaceAll('-', '')
  const admin = abrirPool({ ...process.env, DB_NAME: 'information_schema' })
  let pool, servidor, criado = false
  try {
    await admin.query('CREATE DATABASE ' + nome + ' CHARACTER SET utf8mb4 COLLATE utf8mb4_bin')
    criado = true
    pool = abrirPool({ ...process.env, DB_NAME: nome })
    await migrar(pool)
    const consultar = async email => email.endsWith('@example.test') ? 'valido' : 'invalido'
    servidor = createServer(criarApi(pool, consultar))
    servidor.listen(0, '127.0.0.1')
    await once(servidor, 'listening')
    return await executar('http://127.0.0.1:' + servidor.address().port)
  } finally {
    if (servidor?.listening) await new Promise(resolve => servidor.close(resolve))
    if (pool) await pool.end()
    try { if (criado) await admin.query('DROP DATABASE ' + nome) }
    finally { await admin.end() }
  }
}
