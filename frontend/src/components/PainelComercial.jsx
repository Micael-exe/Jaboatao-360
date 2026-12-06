import { useEffect, useRef, useState } from 'react'
import { aguardarGravacao, pedir, snapshot } from '../data/banco'
import '../pages/Comercial.css'

export default function PainelComercial({ recurso, componente: Conteudo }) {
  const [dados, setDados] = useState(null)
  const [mensagem, setMensagem] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [tentativa, repetir] = useState(0)
  const gravando = useRef(false)
  const url = '/api/' + recurso

  useEffect(() => {
    const controle = new AbortController()
    pedir(url, 'GET', undefined, controle.signal).then(resultado => {
      if (!controle.signal.aborted) setDados(resultado)
    }).catch(e => { if (!controle.signal.aborted) setErro(e.message) })
    return () => controle.abort()
  }, [url, tentativa])

  async function salvar(campos, sucesso) {
    if (gravando.current) return false
    gravando.current = true
    setOcupado(true)
    setErro('')
    setMensagem('')
    const contaId = snapshot()?.contaId
    try {
      await aguardarGravacao()
      if (!contaId || contaId !== snapshot()?.contaId) throw new Error('A conta ativa mudou.')
      const resultado = await pedir(url, 'POST', { ...campos, contaId })
      if (contaId !== snapshot()?.contaId) return false
      setDados(resultado)
      setMensagem(sucesso)
      return true
    } catch (e) {
      setErro(e.message)
      return false
    } finally {
      gravando.current = false
      setOcupado(false)
    }
  }
  return <>
    {erro && <p className="notice" role="alert">{erro}</p>}
    {!dados && (erro
      ? <button className="chip" onClick={() => { setErro(''); repetir(n => n + 1) }}>Tentar novamente</button>
      : <p role="status">Carregando…</p>)}
    {mensagem && <p className="notice" role="status">{mensagem}</p>}
    {dados && <Conteudo {...dados} salvar={salvar} ocupado={ocupado} />}
  </>
}
