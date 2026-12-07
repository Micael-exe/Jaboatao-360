import { useState } from 'react'
import './EscolherRoteiro.css'
const prontos = [
  {id:'orla', nome:'Um dia na orla', descricao:'Praia de Candeias, Feirinha de Candeias e letreiro Eu ♡ Jaboatão.', ids:['way/549249466','node/5304056455','node/14220716760']},
  {id:'compras', nome:'Compras em Piedade', descricao:'Shopping Guararapes e The Garden Open Mall.', ids:['way/152294615','way/543604059']},
  {id:'pracas', nome:'Passeio pelas praças', descricao:'Praça de Massangana e Praça de Cajueiro Seco.', ids:['way/620663011','way/587968301']},
]
export default function EscolherRoteiro({onCriar,onManual,onSelecionar,salvos,ocupado,erro}) {
  const [abrir,setAbrir]=useState(false)
  return <section className="route-choice" aria-label="Escolher como montar o roteiro">
    <div className="route-choice-heading"><h2>Como você quer montar seu roteiro?</h2></div>
    <div className="route-choice-grid">
      <button type="button" className="route-choice-card route-create" onClick={onCriar} disabled={Boolean(ocupado)}>
        <strong>Descobrir lugares e montar roteiro</strong>
        <span>Escolha seus interesses e deslize pelas fotos para encontrar suas próximas paradas.</span>
        <span className="route-choice-cta">Começar <span aria-hidden="true">→</span></span>
      </button>
      <button type="button" className="route-choice-card route-manual" onClick={onManual} disabled={Boolean(ocupado)}>
        <strong>Montar manualmente</strong>
        <span>Já sabe aonde ir? Escolha as paradas no catálogo e organize os horários.</span>
      </button>
    </div>
    <button type="button" className="route-sugestoes" aria-expanded={abrir} onClick={() => setAbrir(!abrir)} disabled={Boolean(ocupado)}>
      {abrir ? 'Ocultar roteiros prontos' : 'Ver roteiros prontos'}
    </button>
    {abrir&&<div className="route-presets"><h3>Roteiros sugeridos</h3><p>As paradas são locais do Mapa. O percurso considera a partida e os horários de cada visita.</p><div className="route-preset-grid">{prontos.map(r=><button key={r.id} type="button" disabled={Boolean(ocupado)} onClick={()=>onSelecionar(r.ids,r.nome)}><strong>{r.nome}</strong><small>{r.descricao}</small><b>Selecionar →</b></button>)}</div><h3>Meus roteiros salvos</h3>{salvos.length?<div className="route-preset-grid">{salvos.map(r=><button key={r.id} type="button" disabled={Boolean(ocupado)||!r.paradas?.length} onClick={()=>onSelecionar(r.paradas.map(p=>String(p.ref)),r.nome)}><strong>{r.nome}</strong><small>{r.paradas?.length||0} paradas cadastradas</small><b>Reutilizar locais →</b></button>)}</div>:<p>Você ainda não tem roteiros salvos.</p>}</div>}
    {ocupado&&<p role="status">Carregando os locais do roteiro…</p>}{erro&&<p role="alert" className="map-erro">{erro}</p>}
  </section>
}
