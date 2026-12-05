import { useState } from 'react'
import { aguardarGravacao, alterar, snapshot } from '../data/banco'
import { prepararFoto } from '../data/foto'

export default function FotoPerfil({ foto }) {
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState('')

  async function salvar(arquivo) {
    const contaId = snapshot()?.contaId
    setOcupado(true)
    setAviso('')
    try {
      const nova = arquivo ? await prepararFoto(arquivo) : null
      if (!contaId || snapshot()?.contaId !== contaId) return
      alterar('fotoPerfil', nova)
      await aguardarGravacao()
      setAviso(nova ? 'Foto salva.' : 'Foto removida.')
    } catch (erro) {
      setAviso(erro.message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="perfil-campo perfil-foto-campo">
      <label htmlFor="perfil-foto">Foto de perfil</label>
      <input id="perfil-foto" className="input" type="file" accept="image/jpeg,image/png,image/webp"
        aria-describedby="perfil-foto-ajuda" disabled={ocupado} onChange={e => {
          const arquivo = e.target.files?.[0]
          e.target.value = ''
          if (arquivo) salvar(arquivo)
        }} />
      <small id="perfil-foto-ajuda">JPG, PNG ou WebP de até 8 MiB. O recorte central é salvo automaticamente.</small>
      {foto && <button type="button" className="home-btn perfil-btn-perigo" disabled={ocupado} onClick={() => salvar(null)}>Remover foto</button>}
      <p role="status">{ocupado ? 'Salvando foto…' : aviso}</p>
    </div>
  )
}
