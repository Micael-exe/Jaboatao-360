import PaginaGuia from '../components/PaginaGuia'
import DescobrirRoteiro from '../mapa/DescobrirRoteiro'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { aguardarGravacao } from '../data/banco'
import useDadosConta from '../hooks/useLocalStorage'
import { buscarItem } from '../data/dados'
import { carregarLocais, categoriasPresentes, horarioFicticio, idAtual } from '../mapa/catalogo'
import { CATEGORIAS } from '../mapa/explorar-dados'
import { Semana } from '../mapa/DetalheParada'

const rascunhoVazio = { id: null, nome: '', data: '', paradas: [] }

// Id único sem depender de backend
const novoId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

export default function Roteiros() {
  const [rascunho, setRascunho] = useDadosConta('j360_rascunho', rascunhoVazio)
  const [salvos, setSalvos] = useDadosConta('j360_roteiros', [])
  const [parametros, setParametros] = useSearchParams()
  const manual = parametros.get('modo') === 'manual'
  const tituloEditor = useRef(null)
  const tituloCatalogo = useRef(null)
  function abrirManual(destino) {
    setParametros({ modo: 'manual' }, { replace: true })
    requestAnimationFrame(() => destino.current?.focus())
  }
  const [filtro, setFiltro] = useState('todos')
  const [mensagem, setMensagem] = useState('')

  const [catalogo, setCatalogo] = useState([])
  const [estadoCatalogo, setEstadoCatalogo] = useState('carregando')
  const [tentativa, repetir] = useState(0)
  useEffect(() => {
    const controle = new AbortController()
    carregarLocais(controle.signal).then(locais => {
      if (!controle.signal.aborted) { setCatalogo(locais); setEstadoCatalogo('pronto') }
    }).catch(() => {
      if (!controle.signal.aborted) setEstadoCatalogo('erro')
    })
    return () => controle.abort()
  }, [tentativa])
  const filtros = ['todos', ...categoriasPresentes(catalogo)]
  const itensFiltrados = catalogo.filter(item => filtro === 'todos' || item.cats.includes(filtro))
  function localDaParada(parada) {
    const atual = catalogo.find(item => item.id === idAtual(parada.ref))
    return atual ?? {nome: parada.nomeMapa || buscarItem(parada.ref)?.nome || parada.ref,
      anterior: estadoCatalogo === 'pronto'}
  }


  const avisar = (texto) => {
    setMensagem(texto)
    setTimeout(() => setMensagem(''), 2500)
  }

  const atualizar = (campos) => setRascunho((r) => ({ ...r, ...campos }))

  const adicionarParada = (item) => {
    const uid = novoId()
    setRascunho((r) => ({ ...r, paradas: [...r.paradas, { uid, ref:item.id, nomeMapa:item.nome, hora:'' }] }))
  }

  const removerParada = (uid) =>
    setRascunho((r) => ({ ...r, paradas: r.paradas.filter((p) => p.uid !== uid) }))

  const alterarHora = (uid, hora) =>
    setRascunho((r) => ({
      ...r,
      paradas: r.paradas.map((p) => (p.uid === uid ? { ...p, hora } : p)),
    }))

  const mover = (index, direcao) =>
    setRascunho((r) => {
      const destino = index + direcao
      if (destino < 0 || destino >= r.paradas.length) return r
      const paradas = [...r.paradas]
      ;[paradas[index], paradas[destino]] = [paradas[destino], paradas[index]]
      return { ...r, paradas }
    })

  const salvar = async () => {
    if (!rascunho.nome.trim()) return avisar('⚠️ Dê um nome ao seu roteiro.')
    if (rascunho.paradas.length === 0) return avisar('⚠️ Adicione ao menos uma parada.')

    if (rascunho.id) {
      setSalvos((lista) => lista.map((r) => (r.id === rascunho.id ? rascunho : r)))
    } else {
      setSalvos((lista) => [{ ...rascunho, id: novoId() }, ...lista])
    }
    setRascunho(rascunhoVazio)
    try { await aguardarGravacao() } catch { return }
    avisar('✅ Roteiro salvo com sucesso!')
  }

  const editar = (roteiro) => {
    setRascunho(roteiro)
    abrirManual(tituloEditor)
  }

  const duplicar = (roteiro) =>
    setSalvos((lista) => [
      { ...roteiro, id: novoId(), nome: `${roteiro.nome} (cópia)` },
      ...lista,
    ])

  const excluir = (id) => {
    setSalvos((lista) => lista.filter((r) => r.id !== id))
    if (rascunho.id === id) setRascunho(rascunhoVazio)
  }

  return (
    <PaginaGuia pagina="roteiros" titulo="Planejamento de roteiros"
      descricao="Escolha as paradas, organize os horários e salve seu passeio por Jaboatão.">
      <p className="notice">
        Seus roteiros e o rascunho ficam salvos na sua conta.
      </p>

      {estadoCatalogo === 'carregando' && <p role="status">Carregando locais do Mapa…</p>}
      {estadoCatalogo === 'erro' && <p role="alert">Não foi possível carregar os locais do Mapa. <button type="button" className="map-link" onClick={() => { setEstadoCatalogo('carregando'); repetir(n=>n+1) }}>Tentar novamente</button></p>}

      {manual ? <>
      <div className="route-back"><button type="button" onClick={() => setParametros({}, { replace: true })}>← Escolher outro modo de roteiro</button></div>
      <div className="guia-colunas">
        {/* Catálogo */}
        <section className="guia-secao">
          <h2 ref={tituloCatalogo} tabIndex={-1} className="text-xl font-bold text-gray-800 mb-3 roteiro-editor-titulo">Escolha as paradas</h2>
          <div className="guia-opcoes mb-4">
            {filtros.map((f) => (
              <button
                key={f}
                onClick={() => setFiltro(f)}
                aria-pressed={filtro === f}
                className={`chip ${filtro === f ? 'chip-on' : ''}`}
              >
                {CATEGORIAS[f]}
              </button>
            ))}
          </div>

          <ul className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {itensFiltrados.map((item) => (
              <li
                key={item.id}
                className="guia-parada"
              >
                {item.foto && <img width="64" height="48" className="w-16 h-12 rounded object-cover" src={item.foto} loading="lazy" alt={item.vistaAerea ? 'Vista aérea de '+item.nome : item.nome} onError={e => {e.currentTarget.hidden=true}}/>}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-800 text-sm break-words">{item.nome}</p>
                  <p className="text-xs text-gray-500">
                    {item.tipo}{item.vistaAerea && ' · Vista aérea'}{horarioFicticio(item, rascunho.data) && ' · Horário fictício'}
                  </p>
                  <Semana local={item}/>
                  {item.credito?.pagina && <small>{item.credito.autor} · <a href={item.credito.pagina}>{item.credito.fonte}</a>{item.credito.urlLicenca && <> · <a href={item.credito.urlLicenca}>{item.credito.licenca}</a></>}</small>}
                </div>
                <button
                  onClick={() => adicionarParada(item)}
                  className="text-xs btn"
                >
                  + Adicionar
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Editor */}
        <section className="guia-secao">
          <div className="flex items-center justify-between mb-3">
            <h2 ref={tituloEditor} tabIndex={-1} className="text-xl font-bold text-gray-800 roteiro-editor-titulo">
              {rascunho.id ? 'Editando roteiro' : 'Novo roteiro'}
            </h2>
            {rascunho.id && (
              <span className="tag">
                Salvo anteriormente
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
            <input
              type="text"
              value={rascunho.nome}
              onChange={(e) => atualizar({ nome: e.target.value })}
              placeholder="Nome do roteiro"
              aria-label="Nome do roteiro"
              className="input"
            />
            <input
              type="date"
              aria-label="Data do passeio"
              value={rascunho.data}
              onChange={(e) => atualizar({ data: e.target.value })}
              className="input"
            />
          </div>

          {rascunho.paradas.length === 0 ? (
            <div className="guia-vazio">
              Nenhuma parada ainda. Adicione itens da lista ao lado.
            </div>
          ) : (
            <ol className="space-y-2 mb-4" aria-label="Paradas do rascunho">
              {rascunho.paradas.map((p, i) => {
                const item = localDaParada(p)
                return (
                  <li
                    key={p.uid}
                    className="guia-parada"
                  >
                    <span className="guia-numero">
                      {i + 1}
                    </span>
                    <p className="flex-1 min-w-0 text-sm font-semibold text-gray-800 break-words">
                      {item.nome}
                      {item.anterior && <small> · Catálogo anterior</small>}
                      {horarioFicticio(item, rascunho.data) && <small> · Horário fictício</small>}
                    </p>
                    <input
                      type="time"
                      value={p.hora}
                      onChange={(e) => alterarHora(p.uid, e.target.value)}
                      aria-label="Horário"
                      className="input input-sm"
                    />
                    <div className="flex gap-1 text-gray-500">
                      <button
                        onClick={() => mover(i, -1)}
                        disabled={i === 0}
                        aria-label="Subir"
                        className="px-1.5 hover:text-green-700 disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
                        onClick={() => mover(i, 1)}
                        disabled={i === rascunho.paradas.length - 1}
                        aria-label="Descer"
                        className="px-1.5 hover:text-green-700 disabled:opacity-30"
                      >
                        ↓
                      </button>
                      <button
                        onClick={() => removerParada(p.uid)}
                        aria-label="Remover"
                        className="px-1.5 hover:text-red-600"
                      >
                        ✕
                      </button>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={salvar}
              className="btn"
            >
              {rascunho.id ? 'Atualizar roteiro' : 'Salvar roteiro'}
            </button>
            <button
              onClick={() => setRascunho(rascunhoVazio)}
              className="text-sm text-gray-500 hover:text-gray-800"
            >
              Limpar
            </button>
            {mensagem && <span className="text-sm text-gray-600">{mensagem}</span>}
          </div>
        </section>
      </div>

      </> : estadoCatalogo === 'pronto' && <DescobrirRoteiro catalogo={catalogo} onManual={() => abrirManual(tituloCatalogo)} />}

      {/* Salvos */}
      <section className="guia-salvos">
        <h2 className="text-2xl font-bold text-gray-800 mb-6">Meus roteiros salvos</h2>
        {salvos.length === 0 ? (
          <p className="text-gray-500 text-sm">Você ainda não salvou nenhum roteiro.</p>
        ) : (
          <div className="guia-lista">
            {salvos.map((r) => (
              <div
                key={r.id}
                className="guia-ficha"
              >
                <span className="tag">
                  {r.paradas.length} {r.paradas.length === 1 ? 'parada' : 'paradas'}
                  {r.data && ` · ${new Date(r.data + 'T00:00:00').toLocaleDateString('pt-BR')}`}
                </span>
                <h3 className="text-lg font-bold text-gray-800 mt-1 mb-2">{r.nome}</h3>
                <ul className="text-gray-500 text-sm space-y-1 mb-4 flex-1">
                  {r.paradas.slice(0, 4).map((p) => {
                    const item = localDaParada(p)
                    return (
                      <li key={p.uid}>
                        {p.hora && <strong>{p.hora} </strong>}
                        {item.nome}{item.anterior && ' · Catálogo anterior'}{horarioFicticio(item,r.data) && ' · Horário fictício'}
                      </li>
                    )
                  })}
                  {r.paradas.length > 4 && <li>+ {r.paradas.length - 4} paradas…</li>}
                </ul>
                <div className="flex gap-3 text-sm font-medium">
                  <button onClick={() => editar(r)} className="text-green-700 hover:underline">
                    Editar
                  </button>
                  <button onClick={() => duplicar(r)} className="text-green-700 hover:underline">
                    Duplicar
                  </button>
                  <button onClick={() => excluir(r.id)} className="text-red-600 hover:underline">
                    Excluir
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </PaginaGuia>
  )
}
