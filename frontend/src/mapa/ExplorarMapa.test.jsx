import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ExplorarMapa from './ExplorarMapa'

// Isola os mosaicos externos. Marcadores conservam apenas os eventos recebidos do mapa.
vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }) => <div>{children}</div>,
  Marker: ({ title, eventHandlers }) => <button aria-label={'Pino: ' + title} onClick={eventHandlers.click} />,
  TileLayer: () => null, Popup: () => null, Polyline: () => null,
  useMap: () => ({ fitBounds: vi.fn(), flyTo: vi.fn(), getZoom: () => 14 }),
  useMapEvents: () => {},
}))

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())
const avancar = ms => act(() => vi.advanceTimersByTime(ms))
const entrar = (el, tipo = 'mouse') => fireEvent.pointerEnter(el, { pointerType: tipo })
const previa = () => screen.queryByRole('img', { name: /^Prévia de/ })
const item = () => screen.getByRole('button', { name: /^Praia de Piedade/ })

it('abre após 600 ms no resultado e retira a prévia ao sair da foto', () => {
  render(<ExplorarMapa />)
  entrar(item())
  avancar(599)
  expect(previa()).toBeNull()
  avancar(1)
  const foto = screen.getByAltText('Prévia de Praia de Piedade')
  fireEvent.load(foto)
  expect(foto).toHaveAttribute('src', expect.stringContaining('photo-'))
  fireEvent.pointerLeave(foto, { pointerType: 'mouse' })
  expect(previa()).toBeNull()
  avancar(100)
  expect(foto).not.toBeInTheDocument()
})

it('cancela a espera ao sair ou filtrar e mantém os marcadores e o toque sem prévia', () => {
  render(<ExplorarMapa />)
  entrar(item())
  avancar(500)
  fireEvent.pointerLeave(item())
  entrar(screen.getByRole('button', { name: 'Pino: Praia de Piedade' }))
  avancar(1500)
  expect(previa()).toBeNull()
  entrar(item(), 'touch')
  avancar(1000)
  expect(previa()).toBeNull()
  entrar(item())
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Museu' } })
  avancar(1000)
  expect(previa()).toBeNull()
})

it('recolhe foto indisponível e mantém o clique que abre a ficha do local', () => {
  render(<ExplorarMapa />)
  entrar(item())
  avancar(1000)
  fireEvent.error(screen.getByAltText('Prévia de Praia de Piedade'))
  avancar(100)
  expect(previa()).toBeNull()
  fireEvent.click(item())
  expect(screen.getByRole('article', { name: 'Detalhes do local' })).toBeVisible()
})
