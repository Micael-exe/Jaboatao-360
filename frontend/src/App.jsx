import { Fragment, useLayoutEffect, useSyncExternalStore } from 'react'
import { aviso, observar, versaoDaConta } from './data/banco'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Negocio from './pages/Negocio'
import Empresa from './pages/Empresa'
import Home from './pages/Home'
import Mapa from './pages/Mapa'
import Sobre from './pages/Sobre'
import Roteiros from './pages/Roteiros'
import Comercio from './pages/Comercio'
import Perfil from './pages/Perfil'
import Login from './pages/Login'
import Cadastro from './pages/Cadastro'
import Navbar from './components/Navbar'
import useSessao, { useTipoUsuario } from './hooks/useSessao'

// Sem login ou cadastro, a tela não abre: a pessoa é levada para a entrada
function Protegida({ children, perfil }) {
  const versao = useSyncExternalStore(observar, versaoDaConta)
  const logado = useSessao()
  const tipo = useTipoUsuario()
  if (!logado) return <Navigate to="/login" replace />
  if (perfil && perfil !== tipo) return <Navigate to="/perfil" replace />
  return <Fragment key={versao}>{children}</Fragment>
}

function RolagemDePagina() {
  const { pathname } = useLocation()
  useLayoutEffect(() => {
    const historico = window.history
    if (!('scrollRestoration' in historico)) return
    const anterior = historico.scrollRestoration
    historico.scrollRestoration = 'manual'
    return () => { historico.scrollRestoration = anterior }
  }, [])
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname])
  return null
}

function App() {
  const mensagem = useSyncExternalStore(observar, aviso)
  return (
    <BrowserRouter>
      <RolagemDePagina />
      <Navbar />
      {mensagem && <p className="notice" role="alert" style={{ position: 'fixed', bottom: 0, left: 12, zIndex: 1200 }}>{mensagem}</p>}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/mapa" element={<Protegida><Mapa /></Protegida>} />
        <Route path="/roteiros" element={<Protegida><Roteiros /></Protegida>} />
        <Route path="/comercio" element={<Protegida><Comercio /></Protegida>} />
        <Route path="/negocio" element={<Protegida perfil="Empreendedor"><Negocio /></Protegida>} />
        <Route path="/empresa" element={<Protegida perfil="Empresa"><Empresa /></Protegida>} />
        <Route path="/perfil" element={<Protegida><Perfil /></Protegida>} />
        <Route path="/login" element={<Login />} />
        <Route path="/cadastro" element={<Cadastro />} />
        <Route path="/sobre" element={<Sobre />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App