import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { acompanharNavegador, carregarSessao } from './data/banco'
import { aplicarTema, temaInicial } from './data/tema'

aplicarTema(temaInicial())
acompanharNavegador()
carregarSessao().then(() => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
))
