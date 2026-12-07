import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ExplorarMapa from './ExplorarMapa'

// Isola os mosaicos externos. Marcadores conservam apenas os eventos recebidos do mapa.
const mapa = vi.hoisted(() => ({ clicar: null }))
vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }) => <div>{children}</div>,
  Marker: ({ title, eventHandlers }) => <button aria-label={'Pino: ' + title} onClick={eventHandlers?.click} />,
  TileLayer: () => null, Popup: () => null, Polyline: () => null,
  useMap: () => ({ fitBounds: vi.fn(), flyTo: vi.fn(), getZoom: () => 14 }),
  useMapEvents: eventos => { mapa.clicar = eventos.click },
}))

// Ficha fixa para que uma atualização legítima do catálogo não altere o cenário.
const publicado = {municipio:'2607901', locais:[{
  id:'way/549249466', nome:'Praia de Candeias', lat:-8.20396, lng:-34.91808, tags:['Praia'],
  foto:'https://upload.wikimedia.org/wikipedia/commons/c/ca/Praia_de_Candeias.jpg',
  credito:{autor:'Bruno Stanly', licenca:'Public domain',
    pagina:'https://commons.wikimedia.org/wiki/File:Praia_de_Candeias.jpg',
    urlLicenca:'https://creativecommons.org/publicdomain/mark/1.0/'},
}]}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(publicado)))
})
async function abrirMapa() {
  await act(async () => { render(<ExplorarMapa />) })
}
afterEach(() => vi.useRealTimers())
const avancar = ms => act(() => vi.advanceTimersByTime(ms))
const entrar = (el, tipo = 'mouse') => fireEvent.pointerEnter(el, { pointerType: tipo })
const previa = () => screen.queryByRole('img', { name: /^Prévia de/ })
const item = () => screen.getByRole('button', { name: /^Praia de Candeias/ })

it('abre após 600 ms no resultado e retira a prévia ao sair da foto', async () => {
  await abrirMapa()
  entrar(item())
  avancar(599)
  expect(previa()).toBeNull()
  avancar(1)
  const foto = screen.getByAltText('Prévia de Praia de Candeias')
  fireEvent.load(foto)
  expect(foto).toHaveAttribute('src', expect.stringContaining('upload.wikimedia.org'))
  fireEvent.pointerLeave(foto, { pointerType: 'mouse' })
  expect(previa()).toBeNull()
  avancar(100)
  expect(foto).not.toBeInTheDocument()
})

it('cancela a espera ao sair ou filtrar e mantém os marcadores e o toque sem prévia', async () => {
  await abrirMapa()
  entrar(item())
  avancar(500)
  fireEvent.pointerLeave(item())
  entrar(screen.getByRole('button', { name: 'Pino: Praia de Candeias' }))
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

it('recolhe foto indisponível e mantém o clique que abre a ficha do local', async () => {
  await abrirMapa()
  entrar(item())
  avancar(1000)
  fireEvent.error(screen.getByAltText('Prévia de Praia de Candeias'))
  avancar(100)
  expect(previa()).toBeNull()
  fireEvent.click(item())
  expect(screen.getByRole('article', { name: 'Detalhes do local' })).toBeVisible()
})

it('exibe os créditos sem atalho externo do marcador, inclusive quando a foto falha', async () => {
  await abrirMapa()
  fireEvent.click(item())
  expect(screen.getByRole('link', {name:'Wikimedia Commons'})).toHaveAttribute('href', expect.stringContaining('File:Praia_de_Candeias'))
  expect(screen.queryByRole('link', {name:/Ver este local no OpenStreetMap/i})).toBeNull()
  fireEvent.error(screen.getByAltText('Praia de Candeias'))
  expect(screen.getByText('Foto do local indisponível.')).toBeVisible()
})

it('permite tentar novamente após falha e distingue erro de busca vazia', async () => {
  fetch.mockResolvedValueOnce(new Response(null,{status:503}))
  await abrirMapa()
  expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível carregar')
  expect(screen.queryByText(/Nenhum local corresponde/)).toBeNull()
  await act(async () => { fireEvent.click(screen.getByText('Tentar novamente')) })
  expect(item()).toBeVisible()
  fireEvent.change(screen.getByRole('searchbox'), {target:{value:'nenhum-local-com-este-nome'}})
  expect(screen.getByText(/Nenhum local corresponde/)).toBeVisible()
})

it.each([
  ['município diferente', {...publicado,municipio:'0000000'}],
  ['lista vazia', {...publicado,locais:[]}],
  ['objeto duplicado', {...publicado,locais:[...publicado.locais,...publicado.locais]}],
  ['coordenada inválida', {...publicado,locais:[{...publicado.locais[0],lat:100}]}],
])('rejeita o arquivo com %s sem exibir dados de exemplo', async (_caso, dados) => {
  fetch.mockResolvedValueOnce(Response.json(dados))
  await abrirMapa()
  expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível carregar')
  expect(screen.queryByRole('button',{name:/^Pino:/})).toBeNull()
})

it('permite abrir e rotear um local mesmo sem fotografia', async () => {
  fetch.mockResolvedValueOnce(Response.json({...publicado,locais:[{...publicado.locais[0],foto:null,credito:null}]}))
  await abrirMapa()
  entrar(item())
  avancar(700)
  expect(screen.queryByAltText(/^Prévia de/)).toBeNull()
  fireEvent.click(item())
  expect(screen.getByText('Foto do local indisponível.')).toBeVisible()
  expect(screen.getByRole('button',{name:'Marcar partida no mapa'})).toBeVisible()
})

it('identifica a vista aérea no balão e na ficha e separa a fonte do horário', async () => {
  const local = {...publicado.locais[0], vistaAerea:true, horario:'9h às 19h.',
    fonteHorario:'https://exemplo.com/horarios', credito:{autor:'Governo de Pernambuco',
      fonte:'PE3D',pagina:'https://exemplo.com/ortofoto'}}
  fetch.mockResolvedValueOnce(Response.json({...publicado,locais:[local]}))
  await abrirMapa()
  entrar(item())
  avancar(600)
  const titulo = 'Vista aérea do endereço de Praia de Candeias'
  fireEvent.load(screen.getByAltText(titulo))
  expect(screen.getByText('Vista aérea · PE3D')).toBeVisible()
  fireEvent.click(item())
  avancar(100)
  expect(screen.getByAltText(titulo)).toBeVisible()
  expect(screen.getByRole('link',{name:'Fonte do horário'})).toHaveAttribute('href',local.fonteHorario)
  expect(screen.getByRole('link',{name:'PE3D'})).toHaveAttribute('href',local.credito.pagina)
  expect(screen.queryByRole('link',{name:/Ver este local/})).toBeNull()
})

it('traça e remove a rota para um ponto real com foto selecionada pela equipe', async () => {
  const local = {...publicado.locais[0], foto:'/dados/fotos/shopping-guararapes.png',
    id:'way/152294615', nome:'Shopping Guararapes', lat:-8.16775, lng:-34.91907,
    tags:['Shopping'], credito:{fonte:'Seleção da equipe'}}
  fetch.mockResolvedValueOnce(Response.json({...publicado,locais:[local]}))
  await abrirMapa()
  fireEvent.click(screen.getByRole('button', { name:/^Shopping Guararapes/ }))
  expect(screen.getByAltText(local.nome)).toHaveAttribute('src',local.foto)
  expect(screen.getByText('Foto selecionada pela equipe')).toBeVisible()
  fireEvent.click(screen.getByRole('button', {name:'Marcar partida no mapa'}))
  const origem = { lat:-8.17510, lng:-34.91660 }
  act(() => mapa.clicar({latlng:origem}))
  fetch.mockResolvedValueOnce(Response.json({code:'Ok',routes:[{distance:1860,duration:281,
    geometry:{coordinates:[[origem.lng,origem.lat],[local.lng,local.lat]]}}]}))
  await act(async () => { fireEvent.click(screen.getByRole('button',{name:'Traçar rota de carro'})) })
  expect(fetch).toHaveBeenLastCalledWith(expect.stringContaining(
    '/route/v1/driving/-34.916600,-8.175100;'+local.lng.toFixed(6)+','+local.lat.toFixed(6)+'?'
  ),expect.objectContaining({signal:expect.anything()}))
  expect(screen.getByText(/1,9 km · 5 min de carro/)).toBeVisible()
  fireEvent.click(screen.getByRole('button',{name:'Remover rota'}))
  expect(screen.queryByText(/min de carro/)).toBeNull()
})
