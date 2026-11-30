import test from 'node:test'
import assert from 'node:assert/strict'
import { senhaValida, cnpjValido, emailValido } from '../../src/regras.mjs'

test('CT-01 • BVA da senha: 5, 6 e 7 caracteres com a mesma composição', () => {
  for (const [valor, esperado] of [['Ab1!x', false], ['Ab1!xy', true], ['Ab1!xyz', true]]) {
    assert.equal(senhaValida(valor), esperado, valor)
  }
})

test('CT-02 • EP: formato de e-mail e dígitos de controle do CNPJ', () => {
  assert.equal(emailValido('pessoa@example.org'), true)
  assert.equal(emailValido('pessoa.example.org'), false)
  assert.equal(cnpjValido('11.222.333/0001-81'), true)
  assert.equal(cnpjValido('11.222.333/0001-82'), false)
  assert.equal(cnpjValido('11.111.111/1111-11'), false)
})
