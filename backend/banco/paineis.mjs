import { randomUUID } from 'node:crypto'
import { exigir } from './dados.mjs'

const perfis = { negocio: 'Empreendedor', empresa: 'Empresa', atendimento: 'Turista' }

function campo(valor, limite, obrigatorio = true) {
  exigir(typeof valor === 'string' && valor.length <= limite && (!obrigatorio || valor.trim()), 'Preencha os campos e confira o tamanho dos textos.')
  return valor.trim()
}

async function ficha(cx, id) {
  const [[salva]] = await cx.execute('SELECT nome, ramo, bairro, descricao, endereco, horario, contato, foto, situacao, versao FROM fichas_comerciais WHERE conta_id=?', [id])
  if (salva) return salva
  const [[base]] = await cx.execute('SELECT nome, ramo, bairro FROM negocios WHERE conta_id=?', [id])
  return { ...base, descricao: '', endereco: '', horario: '', contato: '', foto: '', situacao: 'rascunho', versao: 0 }
}

async function salvarFicha(cx, id, v) {
  exigir(['rascunho','em_analise'].includes(v.situacao), 'Situação de publicação inválida.')
  const atual = await ficha(cx, id)
  exigir(v.versao === atual.versao, 'A ficha mudou. Atualize a página antes de salvar.', 409)
  const enviar = v.situacao === 'em_analise'
  const dados = [campo(v.nome,180), campo(v.ramo,100), campo(v.bairro,120,enviar), campo(v.descricao,900,enviar),
    campo(v.endereco,200,enviar), campo(v.horario,160,enviar), campo(v.contato,160,enviar), campo(v.foto,1200,false)]
  exigir(!dados[7] || (URL.canParse(dados[7]) && new URL(dados[7]).protocol === 'https:'), 'Use uma URL de foto HTTPS.')
  if (atual.versao === 0) {
    await cx.execute('INSERT INTO fichas_comerciais (nome,ramo,bairro,descricao,endereco,horario,contato,foto,situacao,conta_id,versao) VALUES (?,?,?,?,?,?,?,?,?,?,1)', [...dados,v.situacao,id])
  } else {
    await cx.execute('UPDATE fichas_comerciais SET nome=?,ramo=?,bairro=?,descricao=?,endereco=?,horario=?,contato=?,foto=?,situacao=?,versao=versao+1 WHERE conta_id=?', [...dados,v.situacao,id])
  }
}

const camposServico = 's.id,s.titulo,s.descricao,s.disponibilidade,s.ativo,s.versao'
const perguntas = 'SELECT p.id,s.titulo,p.pergunta,p.resposta,p.criada_em AS data FROM perguntas_servico p JOIN servicos_empresa s ON s.id=p.servico_id '

async function listar(cx, id, painel) {
  if (painel === 'negocio') return { ficha: await ficha(cx, id) }
  if (painel === 'empresa') {
    const [servicos] = await cx.execute('SELECT '+camposServico+' FROM servicos_empresa s WHERE s.empresa_id=? ORDER BY s.titulo,s.id',[id])
    const [recebidas] = await cx.execute(perguntas+'WHERE s.empresa_id=? ORDER BY p.resposta IS NULL DESC,p.criada_em DESC,p.id',[id])
    return { servicos, perguntas: recebidas }
  }
  const [servicos] = await cx.execute('SELECT '+camposServico+',n.nome AS empresa FROM servicos_empresa s JOIN negocios n ON n.conta_id=s.empresa_id JOIN contas c ON c.id=n.conta_id WHERE s.ativo=1 AND c.tipo=? ORDER BY n.nome,s.titulo,s.id',['Empresa'])
  const [enviadas] = await cx.execute(perguntas+'WHERE p.visitante_id=? ORDER BY p.criada_em DESC,p.id',[id])
  return { servicos, perguntas: enviadas }
}

async function salvarServico(cx, id, v) {
  const dados = [campo(v.titulo,140),campo(v.descricao,900),campo(v.disponibilidade,160)]
  exigir(typeof v.ativo === 'boolean', 'Informe se o serviço recebe perguntas.')
  if (!v.id) {
    await cx.execute('INSERT INTO servicos_empresa (titulo,descricao,disponibilidade,ativo,id,empresa_id,versao) VALUES (?,?,?,?,?,?,1)', [...dados,v.ativo,randomUUID(),id])
    return
  }
  const [r] = await cx.execute('UPDATE servicos_empresa SET titulo=?,descricao=?,disponibilidade=?,ativo=?,versao=versao+1 WHERE empresa_id=? AND id=? AND versao=?', [...dados,v.ativo,id,campo(v.id,36),v.versao ?? 0])
  exigir(r.affectedRows === 1, 'Serviço indisponível ou alterado. Atualize a página.', 409)
}

export async function atenderPainel(cx, id, painel, metodo, v) {
  const [[conta]] = await cx.execute('SELECT tipo FROM contas WHERE id=?' + (metodo === 'POST' ? ' FOR UPDATE' : ''), [id])
  exigir(conta?.tipo === perfis[painel], 'Esta área pertence a outro perfil.', 403)
  if (metodo === 'GET') return listar(cx, id, painel)
  if (painel === 'negocio') {
    await salvarFicha(cx, id, v)
  } else if (painel === 'atendimento') {
    const pergunta = campo(v.pergunta,700)
    const [r] = await cx.execute('INSERT INTO perguntas_servico (id,servico_id,visitante_id,pergunta) SELECT ?,s.id,?,? FROM servicos_empresa s JOIN contas c ON c.id=s.empresa_id WHERE s.id=? AND s.ativo=1 AND c.tipo=?',
      [randomUUID(),id,pergunta,campo(v.servicoId,36),'Empresa'])
    exigir(r.affectedRows === 1, 'Esse serviço não está disponível.', 409)
  } else if (v.acao === 'responder') {
    const [r] = await cx.execute('UPDATE perguntas_servico p JOIN servicos_empresa s ON s.id=p.servico_id SET p.resposta=? WHERE p.id=? AND s.empresa_id=? AND p.resposta IS NULL',
      [campo(v.resposta,900),campo(v.id,36),id])
    exigir(r.affectedRows === 1, 'Solicitação indisponível ou já concluída.', 409)
  } else {
    exigir(v.acao === 'servico', 'Ação desconhecida.')
    await salvarServico(cx, id, v)
  }
  return listar(cx, id, painel)
}
