import { useState } from 'react'
import PaginaGuia from '../components/PaginaGuia'
import PainelComercial from '../components/PainelComercial'
import { ramos } from '../data/acesso'
import orla from '../assets/jaboatao/hero.webp'

const campos = [
  ['nome','Nome comercial',180,'Ateliê da Orla'],
  ['bairro','Bairro',120,'Candeias'],
  ['endereco','Endereço ou ponto de encontro',200,'Rua e número ou ponto de referência'],
  ['horario','Horário de atendimento',160,'Terça a sábado, das 9h às 17h'],
  ['contato','Contato comercial',160,'Telefone ou e-mail de atendimento'],
  ['foto','Foto da vitrine (URL HTTPS)',1200,'https://…'],
]

function Editor({ ficha, salvar, ocupado }) {
  const [forma, editar] = useState(ficha)
  const [falhaFoto, setFalhaFoto] = useState('')
  function mudar(chave, valor) { editar(anterior => ({ ...anterior, [chave]: valor })) }
  const temFoto = forma.foto.startsWith('https://') && falhaFoto !== forma.foto
  async function gravar(e) {
    e.preventDefault()
    const situacao = e.nativeEvent.submitter?.value || 'rascunho'
    await salvar({ ...forma, versao: ficha.versao, situacao }, situacao === 'rascunho' ? 'Rascunho salvo.' : 'Ficha enviada para análise.')
  }
  return <div className="prof-grade">
    <form className="prof-form" onSubmit={gravar}>
      <h2>Ficha do estabelecimento</h2>
      <label>Ramo de atuação<select className="input" value={forma.ramo} onChange={e => mudar('ramo',e.target.value)} required>
        {[...new Set([forma.ramo, ...ramos])].filter(Boolean).map(r => <option key={r}>{r}</option>)}
      </select></label>
      {campos.map(([chave,rotulo,max,exemplo]) => <label key={chave}>{rotulo}
        <input className="input" value={forma[chave]} maxLength={max} placeholder={exemplo}
          type={chave === 'foto' ? 'url' : 'text'} required={chave === 'nome'} onChange={e => mudar(chave,e.target.value)} />
      </label>)}
      <label className="prof-largo">Descrição<textarea className="input" rows={3} maxLength={900}
        placeholder="O que o visitante encontra no seu negócio?" value={forma.descricao} onChange={e => mudar('descricao',e.target.value)} /></label>
      <div className="prof-acoes prof-largo">
        <button className="chip" disabled={ocupado} value="rascunho">Salvar rascunho</button>
        <button className="btn" disabled={ocupado} value="em_analise">Solicitar publicação</button>
      </div>
    </form>
    <aside className="prof-previa">
      <h2>Prévia da vitrine</h2>
      <figure><img src={temFoto ? forma.foto : orla} alt={temFoto ? forma.nome : 'Orla de Jaboatão, imagem ilustrativa'}
        onError={() => setFalhaFoto(forma.foto)} />{!temFoto && <figcaption>Imagem ilustrativa da orla</figcaption>}</figure>
      <p className="prof-meta">{[forma.ramo,forma.bairro].filter(Boolean).join(' · ')}</p>
      <h3>{forma.nome || 'Nome do estabelecimento'}</h3>
      {forma.descricao && <p>{forma.descricao}</p>}
      <dl>{[['Endereço',forma.endereco],['Atendimento',forma.horario],['Contato',forma.contato]].filter(([,v]) => v).map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <p className="prof-estado">Situação da ficha: <strong>{ficha.situacao === 'em_analise' ? 'Em análise' : 'Rascunho'}</strong></p>
    </aside>
  </div>
}

export default function Negocio() {
  return <PaginaGuia pagina="negocio" titulo="Meu negócio" descricao="Prepare a apresentação do seu estabelecimento para quem visita Jaboatão.">
    <p className="notice">Sua ficha só vai para análise quando você solicitar a publicação.</p>
    <PainelComercial recurso="negocio" componente={Editor} />
  </PaginaGuia>
}
