import { useState } from 'react'
import { trocarSenha } from '../data/banco'
import { mensagemSenha, senhaValida } from '../data/regras'

export default function SenhaPerfil() {
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')
  async function salvar(evento) {
    evento.preventDefault()
    const form = evento.currentTarget
    const dados = new FormData(form)
    const atual = dados.get('atual')
    const nova = dados.get('nova')
    if (!senhaValida(nova)) return setAviso(mensagemSenha)
    if (nova === atual) return setAviso('Escolha uma senha diferente da atual.')
    if (nova !== dados.get('confirmacao')) return setAviso('A confirmação precisa ser igual à nova senha.')
    setOcupado(true)
    setAviso('')
    try {
      await trocarSenha(atual, nova)
      form.reset()
      setAviso('Senha alterada. Use a nova senha no próximo login.')
    } catch (erro) {
      setAviso(erro.message)
    } finally {
      setOcupado(false)
    }
  }
  return (
    <form className="perfil-form perfil-bloco" onSubmit={salvar} aria-labelledby="perfil-seguranca">
      <h3 className="perfil-h3" id="perfil-seguranca">Segurança da conta</h3>
      <p id="perfil-senha-regra" className="perfil-nota">{mensagemSenha}</p>
      <div className="perfil-campos">
        <div className="perfil-campo"><label htmlFor="senha-atual">Senha atual</label>
          <input id="senha-atual" className="input" type="password" name="atual" autoComplete="current-password" maxLength={256} required /></div>
        <div className="perfil-campo"><label htmlFor="senha-nova">Nova senha</label>
          <input id="senha-nova" className="input" type="password" name="nova" autoComplete="new-password" maxLength={256} aria-describedby="perfil-senha-regra" required /></div>
        <div className="perfil-campo"><label htmlFor="senha-confirmacao">Confirmar nova senha</label>
          <input id="senha-confirmacao" className="input" type="password" name="confirmacao" autoComplete="new-password" maxLength={256} required /></div>
      </div>
      <div className="perfil-acoes"><button className="home-btn home-btn--verde" disabled={ocupado}>
        {ocupado ? 'Alterando…' : 'Alterar senha'}
      </button><p role="status">{aviso}</p></div>
    </form>
  )
}
