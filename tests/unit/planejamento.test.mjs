import test from 'node:test'
import assert from 'node:assert/strict'
import { preparar, planejar } from '../../frontend/src/mapa/planejar.js'
import { agoraEmJaboatao, funcionamento, situacao, hora, janelas } from '../../frontend/src/mapa/horarios.js'

test('CT-09 • BVA: visita terminando um minuto antes, no fechamento e depois', () => {
  const horarios = { 6: [['12:00', '15:00']] }
  const local = { id: 'A', nome: 'Museu', duracaoMin: 30, horarios }
  const matriz = [[0, 10], [10, 0]]
  for (const [partida, fim] of [[859,899],[860,900],[861,undefined]]) {
    const { aptos } = preparar([local], { dia: 6, partida })
    assert.equal(planejar(aptos, matriz, partida)[0]?.fim, fim)
  }
  assert.equal(funcionamento(horarios, 6), '12:00–15:00')
  assert.match(situacao(horarios, { dia: 6, minuto: 710 }), /12:00/)
  assert.equal(hora(900), '15:00')
})

test('CT-10 • relógio local, pausas, turno noturno e paradas sem duplicação', () => {
  assert.equal(agoraEmJaboatao(new Date('2026-11-22T01:30:00Z')).minuto, 1350)
  assert.deepEqual(janelas({ 5: [['22:00','02:00']], 6: [] }, 6), [[0,120]])
  assert.equal(funcionamento({}, 4), 'Horário a confirmar')
  const locais = Array.from({length: 12}, (_,i) => ({
    id: String(i), duracaoMin: 10, horarios: { 4: [['09:00','12:00'], ['13:00','18:00']] },
  }))
  const matriz = Array.from({length: 13}, (_,i) => Array.from({length: 13}, (_,j) => Math.abs(i-j)))
  const { aptos } = preparar(locais, { dia:4, partida:690 })
  const agenda = planejar(aptos, matriz, 690)
  assert.equal(new Set(agenda.map(p => p.local.id)).size, 12)
  assert.ok(agenda.every(p => p.fim <= 720 || p.inicio >= 780))
})
