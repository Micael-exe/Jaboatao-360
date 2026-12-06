import assert from 'node:assert/strict'

export async function testarPaineis(chamar) {
  async function cadastrar(categoria, email, negocio) {
    const conta = { nome: 'Conta de teste', cidade: 'Jaboatão', negocio, ramo: 'Passeios e turismo', bairro: 'Piedade' }
    if (categoria === 'empresa') conta.cnpj = '11222333000181'
    const r = await chamar('POST','/api/cadastro',{ categoria,email,conta,senha:'Passeio1!' })
    assert.equal(r.status,201,JSON.stringify(r.dados))
    const cookie = r.headers['Set-Cookie'].split(';')[0]
    return (recurso, dados) => chamar(dados ? 'POST' : 'GET','/api/'+recurso,dados && { ...dados, contaId: r.dados.contaId },cookie)
  }
  const empreendedor = await cadastrar('empreendedor','quiosque@example.test','Quiosque da orla')
  const empresa = await cadastrar('empresa','passeios@example.test','Passeios da orla')
  const outra = await cadastrar('empresa','outra@example.test','Outra empresa')
  const visitante = await cadastrar('turista','visitante@example.test')
  const segundo = await cadastrar('turista','segundo@example.test')

  assert.equal((await chamar('GET','/api/empresa')).status,401)
  assert.equal((await visitante('negocio')).status,403)
  assert.equal((await empreendedor('empresa')).status,403)
  assert.equal((await empresa('negocio',{})).status,403)
  assert.equal((await empresa('atendimento')).status,403)

  const { ficha } = (await empreendedor('negocio')).dados
  assert.equal(ficha.nome,'Quiosque da orla')
  assert.equal((await empreendedor('negocio',{ ...ficha,situacao:'em_analise' })).status,400)
  assert.equal((await empreendedor('negocio',{ ...ficha,foto:'file:///foto' })).status,400)
  const salvo = await empreendedor('negocio',{ ...ficha,descricao:'Artesanato da região' })
  assert.equal(salvo.dados.ficha.versao,1)
  assert.equal((await empreendedor('negocio',ficha)).status,409)
  const completa = { ...salvo.dados.ficha, endereco:'Orla',horario:'Sábados',contato:'Contato no quiosque',situacao:'em_analise' }
  assert.equal((await empreendedor('negocio',completa)).status,200)
  assert.equal((await empreendedor('negocio')).dados.ficha.situacao,'em_analise')

  const servico = { acao:'servico', titulo:'Circuito da orla',descricao:'Passeio guiado',disponibilidade:'Sábados',ativo:true }
  const criado = await empresa('empresa',servico)
  assert.equal(criado.status,200,JSON.stringify(criado.dados))
  const s = criado.dados.servicos[0]
  assert.equal((await outra('empresa',{ ...s, ...servico })).status,409)
  const vitrine = (await visitante('atendimento')).dados.servicos
  assert.equal(vitrine[0].empresa,'Passeios da orla')
  const enviada = await visitante('atendimento',{ servicoId:s.id,pergunta:'Qual o ponto de encontro?' })
  const p = enviada.dados.perguntas[0]
  assert.equal((await segundo('atendimento')).dados.perguntas.length,0)
  assert.equal((await outra('empresa')).dados.perguntas.length,0)
  const resposta = { acao:'responder', id:p.id, resposta:'Na entrada do parque.' }
  assert.equal((await outra('empresa',resposta)).status,409)
  assert.equal((await empresa('empresa',resposta)).status,200)
  assert.equal((await empresa('empresa',resposta)).status,409)
  assert.equal((await visitante('atendimento')).dados.perguntas[0].resposta,resposta.resposta)
  assert.equal((await empresa('empresa',{ ...s, ...servico, ativo:false })).status,200)
  assert.equal((await visitante('atendimento')).dados.servicos.length,0)
  assert.equal((await visitante('atendimento',{ servicoId:s.id,pergunta:'Ainda disponível?' })).status,409)
  assert.equal((await visitante('atendimento')).dados.perguntas.length,1)
}
