import { expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { simularConta } from '../test/conta'

const ficha = { nome:'Quiosque Maré',ramo:'Gastronomia',bairro:'Piedade',endereco:'Orla',contato:'Quiosque 4',horario:'9h às 17h',foto:'',descricao:'Sabores locais',versao:0,situacao:'rascunho' }
const servico = { id:'s1', titulo:'Passeio na orla', descricao:'Passeio guiado', disponibilidade:'Sábados', ativo:1, versao:1,empresa:'Guia da Orla' }
const pergunta = { id:'p1',titulo:servico.titulo, pergunta:'Tem guia?', resposta:null,data:'2026-12-06' }
function abrir(tipo,rota,consultar) {
  simularConta({ tipoUsuario: tipo, nome:'Ana' })
  const fetch = vi.fn(async (url,op) => ({ ok:true,json:async () => consultar?.(url,op.body && JSON.parse(op.body)) }))
  vi.stubGlobal('fetch',fetch)
  window.history.pushState({},'',rota)
  render(<App />)
  return fetch
}

it.each([
  ['Turista','/empresa'],['Turista','/negocio'],['Empresa','/negocio'],['Empreendedor','/empresa'],
])('restringe a URL e o menu em %s → %s', (tipo,rota) => {
  abrir(tipo,rota)
  expect(window.location.pathname).toBe('/perfil')
  const nav = within(screen.getByRole('navigation', { name: '' }))
  for (const [nome,permitido] of [['Empresa',tipo === 'Empresa'],['Negócio',tipo === 'Empreendedor']]) {
    expect(Boolean(nav.queryByRole('link',{name:nome}))).toBe(permitido)
  }
})

it('usa os dados do cadastro, atualiza a prévia e envia a ficha para análise', async () => {
  const user = userEvent.setup()
  const fetch = abrir('Empreendedor','/negocio',(_url,v) => ({ ficha: v ? { ...v,versao:1 } : ficha }))
  const nome = await screen.findByLabelText('Nome comercial')
  expect(nome).toHaveValue(ficha.nome)
  await user.clear(nome)
  await user.type(nome,'Ateliê')
  expect(within(screen.getByRole('complementary')).getByRole('heading',{name:'Ateliê'})).toBeVisible()
  await user.click(screen.getByRole('button',{name:'Solicitar publicação'}))
  expect(await screen.findByText('Em análise')).toBeVisible()
  expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toMatchObject({contaId:'id-teste',nome:'Ateliê',situacao:'em_analise'})
})

it('permite editar um serviço e responder a uma solicitação', async () => {
  const user = userEvent.setup()
  const fetch = abrir('Empresa','/empresa',(_url,v) => ({
    servicos:[servico],perguntas:[{...pergunta,resposta:v?.resposta || null}],
  }))
  await user.click(await screen.findByRole('button',{name:'Editar Passeio na orla'}))
  expect(screen.getByLabelText('Título')).toHaveValue(servico.titulo)
  await user.click(screen.getByLabelText(/Exibir em Comércio/))
  await user.click(screen.getByRole('button',{name:'Salvar serviço'}))
  expect(JSON.parse(fetch.mock.calls.at(-1)[1].body)).toMatchObject({acao:'servico',id:'s1',ativo:false})
  await user.type(screen.getByLabelText('Sua resposta'),'Sim, tem guia.')
  await user.click(screen.getByRole('button',{name:'Responder e concluir'}))
  await user.click(await screen.findByRole('button',{name:'Concluídas (1)'}))
  expect(screen.getByText('Sim, tem guia.')).toBeVisible()
})

it('mostra o serviço em Comércio e permite acompanhar a pergunta enviada', async () => {
  const user = userEvent.setup()
  abrir('Turista','/comercio',(_url,v) => ({servicos:[servico],perguntas:v ? [pergunta] : []}))
  await user.click(screen.getByRole('button',{name:'Ver serviços e minhas solicitações'}))
  await user.type(await screen.findByLabelText('Pergunta sobre Passeio na orla'),pergunta.pergunta)
  await user.click(screen.getByRole('button',{name:'Pedir informações'}))
  expect(await screen.findByText('Aguardando resposta da empresa.')).toBeVisible()
})
