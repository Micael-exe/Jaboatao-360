import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import Mapa from './Mapa'

vi.mock('../mapa/ExplorarMapa', () => ({ default: () => <section aria-label="Explorar pontos de interesse" /> }))

it('abre a exploração diretamente, com o planejador reservado à página Roteiros', () => {
  render(<Mapa />)
  expect(screen.getByRole('region', { name: 'Explorar pontos de interesse' })).toBeVisible()
  expect(screen.queryByRole('navigation', { name: 'Modo do mapa' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Descobrir lugares e montar roteiro/ })).not.toBeInTheDocument()
})
