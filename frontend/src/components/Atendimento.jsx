import { useState } from 'react'
import PainelComercial from './PainelComercial'
import { useTipoUsuario } from '../hooks/useSessao'

function Perguntar({ servicos, perguntas, salvar, ocupado }) {
  return <div className="prof-atendimento">
    <h3>Serviços disponíveis</h3>
    {!servicos.length && <p>Ainda não há serviços recebendo perguntas.</p>}
    {servicos.map(s => <article key={s.id} className="prof-pedido"><p className="prof-meta">{s.empresa}</p>
      <h4>{s.titulo}</h4><p>{s.descricao}</p><p>{s.disponibilidade}</p>
      <form onSubmit={async e => {
        e.preventDefault()
        const form = e.currentTarget
        if (await salvar({ servicoId: s.id, pergunta: new FormData(form).get('pergunta') }, 'Pergunta enviada. Acompanhe em Minhas solicitações.')) form.reset()
      }}><label>Pergunta sobre {s.titulo}<textarea className="input" name="pergunta" required maxLength={700} rows={2} /></label>
        <button className="btn" disabled={ocupado}>Pedir informações</button></form></article>)}
    <h3>Minhas solicitações</h3>
    {!perguntas.length && <p>Você ainda não enviou perguntas.</p>}
    {perguntas.map(p => <article className="prof-pedido" key={p.id}><p className="prof-meta">{p.titulo}</p>
      <h4>{p.pergunta}</h4><p>{p.resposta || 'Aguardando resposta da empresa.'}</p></article>)}
  </div>
}

export default function Atendimento() {
  const [aberto, abrir] = useState(false)
  const tipo = useTipoUsuario()
  if (tipo !== 'Turista') return null
  return <section className="prof-visitante"><h2>Atendimento das empresas</h2>
    <button className="chip" aria-expanded={aberto} onClick={() => abrir(!aberto)}>{aberto ? 'Fechar atendimento' : 'Ver serviços e minhas solicitações'}</button>
    {aberto && <PainelComercial recurso="atendimento" componente={Perguntar} />}
  </section>
}
