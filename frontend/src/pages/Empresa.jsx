import { useState } from 'react'
import PaginaGuia from '../components/PaginaGuia'
import PainelComercial from '../components/PainelComercial'

const novo = { titulo: '', descricao: '', disponibilidade: '', ativo: true }
function Servicos({ servicos, salvar, ocupado }) {
  const [forma, editar] = useState(novo)
  const campo = (k,v) => editar(a => ({ ...a, [k]: v }))
  async function gravar(e) {
    e.preventDefault()
    if (await salvar({ ...forma, acao: 'servico' }, 'Serviço salvo.')) editar(novo)
  }
  return <section className="prof-servicos"><h2>Meus serviços</h2>
    {servicos.map(s => <article className="prof-linha" key={s.id}><div><h3>{s.titulo}</h3>
      <p>{s.disponibilidade} · {s.ativo ? 'Recebendo perguntas' : 'Pausado'}</p></div>
      <button className="chip" disabled={ocupado} onClick={() => editar({ ...s, ativo: Boolean(s.ativo) })} aria-label={'Editar ' + s.titulo}>Editar</button>
    </article>)}
    <form className="prof-form prof-servico-form" onSubmit={gravar}>
      <h3>{forma.id ? 'Editar serviço' : 'Novo serviço'}</h3>
      <label>Título<input className="input" required maxLength={140} placeholder="Passeio guiado pela orla" value={forma.titulo} onChange={e => campo('titulo',e.target.value)} /></label>
      <label>Disponibilidade<input className="input" required maxLength={160} placeholder="Sábados, às 9h" value={forma.disponibilidade} onChange={e => campo('disponibilidade',e.target.value)} /></label>
      <label className="prof-largo">Descrição do serviço<textarea className="input" required maxLength={900} rows={3} value={forma.descricao} onChange={e => campo('descricao',e.target.value)} /></label>
      <label className="prof-check prof-largo"><input type="checkbox" checked={forma.ativo} onChange={e => campo('ativo',e.target.checked)} /> Exibir em Comércio e receber perguntas</label>
      <div className="prof-acoes prof-largo"><button className="btn" disabled={ocupado}>Salvar serviço</button>
        {forma.id && <button type="button" className="chip" disabled={ocupado} onClick={() => editar(novo)}>Cancelar edição</button>}</div>
    </form>
  </section>
}

function Caixa({ perguntas, salvar, ocupado }) {
  const [filtro, filtrar] = useState('Pendentes')
  const pendentes = perguntas.filter(p => !p.resposta)
  const lista = filtro === 'Pendentes' ? pendentes : perguntas.filter(p => p.resposta)
  return <section className="prof-caixa"><h2>Solicitações recebidas</h2>
    <div className="prof-acoes">{['Pendentes','Concluídas'].map(f => <button key={f} className={'chip ' + (f === filtro ? 'chip-on' : '')}
      aria-pressed={f === filtro} onClick={() => filtrar(f)}>{f} ({f === 'Pendentes' ? pendentes.length : perguntas.length - pendentes.length})</button>)}</div>
    {!lista.length && <p>Nenhuma solicitação {filtro === 'Pendentes' ? 'pendente' : 'concluída'}.</p>}
    {lista.map(p => <article className="prof-pedido" key={p.id}><p className="prof-meta">{p.titulo} · {p.data.slice(0,10).split('-').reverse().join('/')}</p>
      <h3>{p.pergunta}</h3>{p.resposta ? <p>{p.resposta}</p> : <form onSubmit={e => {
        e.preventDefault()
        salvar({ acao: 'responder', id: p.id, resposta: new FormData(e.currentTarget).get('resposta') }, 'Resposta enviada. Solicitação concluída.')
      }}><label>Sua resposta<textarea className="input" name="resposta" required maxLength={900} rows={3} /></label>
        <button className="btn" disabled={ocupado}>Responder e concluir</button></form>}</article>)}
    {!perguntas.length && <details><summary>Ver exemplo de atendimento</summary><p><strong>Pergunta:</strong> O passeio acontece aos domingos?</p><p><strong>Resposta:</strong> Aos domingos temos uma saída às 9h, no ponto de encontro da orla.</p></details>}
  </section>
}

function Operacao({ servicos, perguntas, salvar, ocupado }) {
  return <div className="prof-grade prof-operacao">
    <Servicos servicos={servicos} salvar={salvar} ocupado={ocupado} />
    <Caixa perguntas={perguntas} salvar={salvar} ocupado={ocupado} />
  </div>
}

export default function Empresa() {
  return <PaginaGuia pagina="empresa" titulo="Minha empresa" descricao="Apresente seus serviços e responda às dúvidas de quem está planejando um passeio.">
    <p className="notice">Sua empresa recebe perguntas sobre os serviços que disponibiliza em Comércio.</p>
    <PainelComercial recurso="empresa" componente={Operacao} />
  </PaginaGuia>
}
