import { catalogoPublicado, exemplo, simularConta } from '../test/conta'
import { receberConta, snapshot } from '../data/banco'
import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import Roteiros from './Roteiros'

const botoesAdicionar = () => screen.getAllByRole('button', { name: '+ Adicionar' })
const nomeDoRoteiro = () => screen.getByPlaceholderText('Nome do roteiro')
const nomesNoEditor = () =>
  within(screen.getByRole('list',{name:'Paradas do rascunho'})).getAllByRole('listitem').map(el => el.querySelector('p').firstChild.textContent)

beforeEach(() => simularConta())

describe('Tela de Roteiros', () => {
  it('abre a descoberta como primeira opção e mantém o editor manual em segundo lugar', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><Roteiros /></MemoryRouter>)
    const opcoes = await screen.findAllByRole('button')
    expect(opcoes[0]).toHaveAccessibleName(/Descobrir lugares e montar roteiro/)
    expect(opcoes[1]).toHaveAccessibleName(/Montar manualmente/)
    expect(screen.queryByPlaceholderText('Nome do roteiro')).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: /Montar manualmente/ }))
    expect(screen.getByText(/Nenhuma parada ainda/)).toBeInTheDocument()
    expect(screen.getByText('Você ainda não salvou nenhum roteiro.')).toBeInTheDocument()
  })

  it('conserva a parada histórica de um rascunho anterior', async () => {
    const conta = exemplo()
    conta.dados.rascunho.paradas = [{ uid: 'teste', ref: 'c-1', hora: '' }]
    receberConta(conta)
    render(<MemoryRouter initialEntries={['/roteiros?modo=manual']}><Roteiros /></MemoryRouter>)
    const parada = within(screen.getByRole('list', { name: 'Paradas do rascunho' }))
    expect(await parada.findByText(/Catálogo anterior/)).toBeVisible()
    expect(parada.getByText('Quiosque Sabor do Mar', {exact:false})).toBeVisible()
  })

  it('não salva um roteiro sem nome', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><Roteiros /></MemoryRouter>)
    await user.click(await screen.findByRole('button', { name: /Montar manualmente/ }))
    await user.click(screen.getByRole('button', { name: 'Salvar roteiro' }))
    expect(screen.getByText(/Dê um nome ao seu roteiro/)).toBeInTheDocument()
  })

  it('não salva um roteiro sem paradas', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><Roteiros /></MemoryRouter>)
    await user.click(await screen.findByRole('button', { name: /Montar manualmente/ }))
    await user.type(nomeDoRoteiro(), 'Meu passeio')
    await user.click(screen.getByRole('button', { name: 'Salvar roteiro' }))
    expect(screen.getByText(/Adicione ao menos uma parada/)).toBeInTheDocument()
  })

  it('cria e salva um roteiro com uma parada', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><Roteiros /></MemoryRouter>)
    await user.click(await screen.findByRole('button', { name: /Montar manualmente/ }))
    await user.type(nomeDoRoteiro(), 'Meu passeio')
    await user.click(botoesAdicionar()[0])
    await user.click(screen.getByRole('button', { name: 'Salvar roteiro' }))

    expect(screen.getByText(/Roteiro salvo com sucesso/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Meu passeio' })).toBeInTheDocument()
    expect(screen.getByText(/1 parada/)).toBeInTheDocument()
    expect(nomeDoRoteiro()).toHaveValue('')
    const [parada] = snapshot().dados.roteiros[0].paradas
    expect(parada).toMatchObject({ref:catalogoPublicado.locais[0].id,nomeMapa:catalogoPublicado.locais[0].nome})
    expect(parada.uid).toMatch(/^[\w-]{1,100}$/)
  })

  it('reorganiza as paradas com os botões de subir e descer', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><Roteiros /></MemoryRouter>)
    await user.click(await screen.findByRole('button', { name: /Montar manualmente/ }))
    await user.click(botoesAdicionar()[0])
    await user.click(botoesAdicionar()[1])
    expect(nomesNoEditor()).toEqual(catalogoPublicado.locais.slice(0,2).map(l=>l.nome))

    await user.click(screen.getAllByLabelText('Subir')[1])
    expect(nomesNoEditor()).toEqual(catalogoPublicado.locais.slice(0,2).reverse().map(l=>l.nome))
  })

  it('remove uma parada do roteiro', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><Roteiros /></MemoryRouter>)
    await user.click(await screen.findByRole('button', { name: /Montar manualmente/ }))
    await user.click(botoesAdicionar()[0])
    await user.click(screen.getByLabelText('Remover'))
    expect(screen.getByText(/Nenhuma parada ainda/)).toBeInTheDocument()
  })

  it('filtra o catálogo por comércio', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><Roteiros /></MemoryRouter>)
    await user.click(await screen.findByRole('button', { name: /Montar manualmente/ }))
    await user.click(screen.getByRole('button', { name: 'Comércio' }))
    expect(screen.queryByText('Quiosque Sabor do Mar')).toBeNull()
    expect(screen.getByText('Mercadinho Melhor Preço')).toBeVisible()
    expect(screen.queryByText('Praia de Candeias')).not.toBeInTheDocument()
  })

  it('duplica e exclui roteiros salvos', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><Roteiros /></MemoryRouter>)
    await user.click(await screen.findByRole('button', { name: /Montar manualmente/ }))
    await user.type(nomeDoRoteiro(), 'Meu passeio')
    await user.click(botoesAdicionar()[0])
    await user.click(screen.getByRole('button', { name: 'Salvar roteiro' }))

    await user.click(screen.getByRole('button', { name: 'Duplicar' }))
    expect(screen.getByRole('heading', { name: 'Meu passeio (cópia)' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Escolher outro modo/ }))
    await user.click(screen.getAllByRole('button', { name: 'Editar' })[0])
    expect(nomeDoRoteiro()).toHaveValue('Meu passeio (cópia)')

    await user.click(screen.getAllByRole('button', { name: 'Excluir' })[0])
    expect(screen.getAllByRole('button', { name: 'Excluir' })).toHaveLength(1)
  })
})

it('mantém a correspondência da Praia de Candeias antiga e o rótulo de horário após reabrir o roteiro', async () => {
  const conta = exemplo()
  conta.dados.roteiros = [{id:'antigo', nome:'Passeio salvo', data:'2026-12-08', paradas:[
    {uid:'antiga',ref:'a-2',hora:'09:00'},
    {uid:'feira',ref:'node/5304056455',nomeMapa:'Feirinha de Candeias',hora:'18:00'},
  ]}]
  receberConta(conta)
  render(<MemoryRouter><Roteiros /></MemoryRouter>)
  await screen.findByRole('button',{name:/Descobrir lugares/})
  expect(screen.getByText(/Praia de Candeias · Horário fictício/)).toBeVisible()
  expect(screen.getByText('Feirinha de Candeias')).toBeVisible()
  expect(screen.queryByText(/Catálogo anterior/)).toBeNull()
})
