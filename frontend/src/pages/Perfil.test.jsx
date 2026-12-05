import { exemplo, simularConta } from '../test/conta'
import { receberConta, snapshot } from '../data/banco'
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import Perfil from './Perfil'

const renderPerfil = () =>
  render(
    <MemoryRouter>
      <Perfil />
    </MemoryRouter>,
  )

beforeEach(() => simularConta())

describe('Tela de Perfil', () => {
  it('mostra os dados iniciais e o resumo', () => {
    renderPerfil()
    const topo = screen.getByRole('region', { name: 'Olá, Visitante Jaboatão' })
    const titulo = within(topo).getByRole('heading', { level: 1, name: 'Olá, Visitante Jaboatão' })
    expect(titulo).toHaveTextContent('Olá, Visitante Jaboatão')
    expect(topo).not.toHaveTextContent(/Turista|Recife|ana@exemplo.com/)
    expect(screen.getByLabelText('E-mail')).toHaveValue('ana@exemplo.com')
    expect(screen.getByText('Roteiros salvos')).toBeInTheDocument()
  })

  it('atualiza os dados da conta ao salvar', async () => {
    const user = userEvent.setup()
    renderPerfil()
    const campoNome = screen.getByDisplayValue('Visitante Jaboatão')
    await user.clear(campoNome)
    await user.type(campoNome, 'Maria')
    await user.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(screen.getByText(/Dados atualizados/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Olá, Maria' })).toBeInTheDocument()
    expect(snapshot().dados.conta.nome).toBe('Maria')
  })

  it('salva a cor em Aparência sem enviar as alterações de Informações', async () => {
    const user = userEvent.setup()
    renderPerfil()
    await user.type(screen.getByLabelText('Cidade'), ' pendente')
    await user.click(screen.getByRole('button', { name: 'Cor do avatar: Sol' }))
    expect(snapshot().dados.conta.cidade).toBe('Recife')
    expect(snapshot().dados.conta.avatar).toBe('sol')
  })

  it('usa o mesmo formato de botão nas ações da conta e permite remover a foto', async () => {
    const conta = exemplo()
    conta.dados.fotoPerfil = 'data:image/jpeg;base64,AA=='
    receberConta(conta)
    renderPerfil()
    for (const nome of ['Remover foto', 'Sair da conta']) {
      expect(screen.getByRole('button', { name: nome })).toHaveClass('home-btn', 'perfil-btn-perigo')
    }
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toHaveClass('home-btn')
    expect(screen.getByRole('button', { name: 'Alterar senha' })).toHaveClass('home-btn')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Remover foto' }))
    expect(await screen.findByText('Foto removida.')).toBeVisible()
    expect(snapshot().dados.fotoPerfil).toBeNull()
  })

  it('explica por que um arquivo incompatível foi recusado', async () => {
    renderPerfil()
    const arquivo = new File(['texto'], 'nota.txt', { type: 'text/plain' })
    fireEvent.change(screen.getByLabelText('Foto de perfil'), { target: { files: [arquivo] } })
    expect(await screen.findByText('Escolha uma imagem JPG, PNG ou WebP.')).toBeInTheDocument()
    expect(snapshot().dados.fotoPerfil).toBeUndefined()
  })

  it('pede que a confirmação corresponda à nova senha', async () => {
    renderPerfil()
    fireEvent.change(screen.getByLabelText('Senha atual'), { target: { value: 'Atual1!' } })
    fireEvent.change(screen.getByLabelText('Nova senha'), { target: { value: 'Outra2!' } })
    fireEvent.change(screen.getByLabelText('Confirmar nova senha'), { target: { value: 'Outra3!' } })
    fireEvent.click(screen.getByRole('button', { name: 'Alterar senha' }))
    expect(await screen.findByText('A confirmação precisa ser igual à nova senha.')).toBeInTheDocument()
  })

  it('exibe os três atalhos locais somente em Conta, cada um com os controles correspondentes', async () => {
    const user = userEvent.setup()
    renderPerfil()
    const indice = screen.getByRole('navigation', { name: 'Seções do perfil' })
    for (const [nome, id, campo] of [
      ['Aparência', 'perfil-aparencia', 'Foto de perfil'],
      ['Informações', 'perfil-informacoes', 'Nome'],
      ['Segurança', 'perfil-seguranca', 'Senha atual'],
    ]) {
      const link = within(indice).getByRole('link', { name: nome })
      expect(link).toHaveAttribute('href', '#' + id)
      expect(document.getElementById(id)).toHaveTextContent(nome)
      expect(within(screen.getByRole('region', { name: nome })).getByLabelText(campo)).toBeVisible()
    }
    await user.click(within(indice).getByRole('button', { name: 'Preferências' }))
    expect(within(indice).queryByRole('link')).not.toBeInTheDocument()
    await user.click(within(indice).getByRole('button', { name: 'Conta' }))
    expect(within(indice).getAllByRole('link')).toHaveLength(3)
  })

  it('salva interesses automaticamente', async () => {
    const user = userEvent.setup()
    renderPerfil()
    await user.click(screen.getByRole('button', { name: /Preferências/ }))
    await user.click(screen.getByRole('button', { name: /Aventura/ }))
    expect(snapshot().dados.preferencias.interesses).toContain('aventura')
  })

  it('liga e desliga notificações', async () => {
    const user = userEvent.setup()
    renderPerfil()
    await user.click(screen.getByRole('button', { name: /Preferências/ }))
    const opcao = screen.getByRole('checkbox', { name: /Ofertas do comércio local/ })
    expect(opcao).not.toBeChecked()
    await user.click(opcao)
    expect(opcao).toBeChecked()
  })

  it('registra e remove visitas no histórico', async () => {
    const user = userEvent.setup()
    renderPerfil()
    await user.click(screen.getByRole('button', { name: /Histórico de visitas/ }))
    expect(screen.queryAllByRole('button', { name: 'Remover' })).toHaveLength(0)

    fireEvent.change(document.querySelector('input[type="date"]'), {
      target: { value: '2026-10-01' },
    })
    await user.click(screen.getByRole('button', { name: '+ Registrar visita' }))
    expect(screen.getAllByRole('button', { name: 'Remover' })).toHaveLength(1)

    await user.click(screen.getAllByRole('button', { name: 'Remover' })[0])
    expect(screen.queryAllByRole('button', { name: 'Remover' })).toHaveLength(0)
  })
})
