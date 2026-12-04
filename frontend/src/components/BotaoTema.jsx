import { useEffect, useState } from 'react'
import { aplicarTema, consultaTema, guardarTema, temaInicial } from '../data/tema'
import './Tema.css'

export default function BotaoTema() {
  const [tema, setTema] = useState(temaInicial)
  useEffect(() => {
    const sistema = window.matchMedia?.(consultaTema)
    const sincronizar = () => {
      const atual = temaInicial()
      aplicarTema(atual)
      setTema(atual)
    }
    const outraAba = e => { if (!e.key || e.key === 'j360_tema') sincronizar() }
    sincronizar()
    sistema?.addEventListener('change', sincronizar)
    window.addEventListener('storage', outraAba)
    return () => {
      sistema?.removeEventListener('change', sincronizar)
      window.removeEventListener('storage', outraAba)
    }
  }, [])
  const escuro = tema === 'escuro'
  const rotulo = escuro ? 'Ativar modo claro' : 'Ativar modo escuro'
  return (
    <button type="button" className="nav-tema" aria-label={rotulo} title={rotulo} onClick={() => {
      const proximo = escuro ? 'claro' : 'escuro'
      aplicarTema(proximo)
      guardarTema(proximo)
      setTema(proximo)
    }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {escuro ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></>
          : <path d="M20.8 13.2A8.9 8.9 0 0 1 10.8 3.1a9 9 0 1 0 10 10.1Z" />}
      </svg>
    </button>
  )
}
