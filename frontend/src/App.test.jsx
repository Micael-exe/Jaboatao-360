import { beforeEach, describe, expect, it } from 'vitest'
import userEvent from '@testing-library/user-event'
import { act, render, screen } from '@testing-library/react'
import App from './App'
import { simularConta } from './test/conta'
import { receberConta, snapshot } from './data/banco'

beforeEach(() => window.history.pushState({}, '', '/'))

describe('Rotas protegidas', () => {
  it.each(['/mapa', '/roteiros', '/comercio', '/perfil', '/negocio', '/empresa'])(
    'leva %s para o login quando não há sessão',
    (rota) => {
      window.history.pushState({}, '', rota)
      render(<App />)
      expect(screen.getByRole('heading', { name: 'Login de turista' })).toBeInTheDocument()
      expect(window.location.pathname).toBe('/login')
    },
  )

  it('abre o perfil quando há sessão', () => {
    simularConta({nome:'Ana'})
    window.history.pushState({}, '', '/perfil')
    render(<App />)
    expect(window.location.pathname).toBe('/perfil')
    expect(screen.getByRole('heading', { level: 1, name: 'Olá, Ana' })).toBeInTheDocument()
  })

  it('volta ao topo ao trocar de página e recria a saudação ao retornar ao Perfil', async () => {
    const user = userEvent.setup()
    simularConta({ nome: 'Ana' })
    window.history.pushState({}, '', '/perfil')
    render(<App />)
    const primeiro = screen.getByRole('heading', { name: 'Olá, Ana' })
    window.scrollTo.mockClear()
    await user.click(screen.getByRole('button', { name: 'Preferências' }))
    expect(window.scrollTo).not.toHaveBeenCalled()
    const topo = { top: 0, left: 0, behavior: 'instant' }
    await user.click(screen.getAllByRole('link', { name: 'Sobre' })[0])
    expect(window.scrollTo).toHaveBeenLastCalledWith(topo)
    window.scrollTo.mockClear()
    await user.click(screen.getAllByRole('link', { name: 'Perfil' })[0])
    expect(window.scrollTo).toHaveBeenLastCalledWith(topo)
    expect(screen.getByRole('heading', { name: 'Olá, Ana' })).not.toBe(primeiro)
  })

  it('usa o mesmo estilo de aviso em Perfil, Roteiros e Comércio', async () => {
    const user = userEvent.setup()
    simularConta({ nome: 'Ana' })
    window.history.pushState({}, '', '/perfil')
    render(<App />)
    expect(screen.getByText(/Seus dados, preferências e visitas/)).toHaveClass('notice')
    await user.click(screen.getAllByRole('link', { name: 'Roteiros' })[0])
    expect(screen.getByText(/Seus roteiros e o rascunho/)).toHaveClass('notice')
    await user.click(screen.getAllByRole('link', { name: 'Comércio' })[0])
    expect(screen.getByText(/Dados demonstrativos/)).toHaveClass('notice')
  })

  it('sai pelo perfil, oculta os links restritos e preserva os dados locais', async () => {
    simularConta({nome:'Ana'})
    localStorage.setItem('j360_roteiros', '[]')
    window.history.pushState({}, '', '/perfil')
    render(<App />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Sair da conta' }))
    expect(window.location.pathname).toBe('/login')
    expect(localStorage.getItem('j360_sessao')).toBeNull()
    expect(snapshot()).toBeNull()
    expect(localStorage.getItem('j360_roteiros')).toBe('[]')
    expect(screen.queryByRole('link', { name: 'Perfil' })).not.toBeInTheDocument()
  })

  it('fecha a tela protegida quando outra aba encerra a sessão', () => {
    simularConta({nome:'Ana'})
    window.history.pushState({}, '', '/roteiros')
    render(<App />)
    act(() => {
      receberConta(null)
    })
    expect(window.location.pathname).toBe('/login')
  })

  it('mantém as páginas públicas abertas sem sessão', () => {
    window.history.pushState({}, '', '/sobre')
    render(<App />)
    expect(window.location.pathname).toBe('/sobre')
  })
})
