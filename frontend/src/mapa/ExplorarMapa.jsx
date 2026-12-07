import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents } from 'react-leaflet'
import { divIcon, DomEvent } from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { carregarMapa } from './locais-publicados'
import { CENTRO, CATEGORIAS, filtrar, temCoordenadas } from './explorar-dados'
import { consultarRota } from './rota-explorar'
import simbolos from './icones-locais.svg?no-inline'
import './ExplorarMapa.css'

function simboloDaCategoria(cat) {
  const simbolo = ['shopping', 'comercio', 'artesanato'].includes(cat) ? 'compras' : cat
  return `${simbolos}#${simbolo}`
}

function marcador(local, selecionado) {
  return divIcon({
    className: selecionado ? 'exp-marker exp-marker-selected' : 'exp-marker',
    html: `<svg aria-hidden="true" focusable="false"><use href="${simboloDaCategoria(local.cat)}"></use></svg>`,
    iconSize: [32, 32], iconAnchor: [16, 32], popupAnchor: [0, -30],
  })
}
const gpsIcon=divIcon({className:'exp-gps-marker',html:'<span></span>',iconSize:[22,22],iconAnchor:[11,11]})
const pos=l=>[l.lat,l.lng]
const km=d=>d==null?'':d<1?`${Math.round(d*1000)} m`:`${d.toLocaleString('pt-BR',{maximumFractionDigits:1})} km`
function Controles({pontos,alvo,ajuste,rota,escolhendo,onOrigem}) {
  const mapa=useMap()
  useMapEvents({click(e){if(escolhendo)onOrigem({lat:e.latlng.lat,lng:e.latlng.lng})}})
  useEffect(()=>{if(rota)mapa.fitBounds(rota.linha,{padding:[45,45],maxZoom:15})},[mapa,rota])
  const iniciais=useRef(pontos)
  useEffect(()=>{iniciais.current=pontos},[pontos])
  useEffect(()=>{
    const lista=iniciais.current
    if(lista.length) mapa.fitBounds(lista.map(pos),{padding:[45,45],maxZoom:15})
  },[mapa,ajuste])
  useEffect(()=>{if(alvo) mapa.flyTo(pos(alvo), Math.max(mapa.getZoom(),15),{duration:.45})},[mapa,alvo])
  const centralizar = useRef(null)
  useEffect(() => { DomEvent.disableClickPropagation(centralizar.current) }, [])
  return <button ref={centralizar} type="button" className="exp-center" onClick={()=>{if(pontos.length)mapa.fitBounds(pontos.map(pos),{padding:[45,45],maxZoom:15})}}>Enquadrar todos os pontos</button>
}
function Detalhes({local:l,fechar,origem,rota,carregando,onRota,onManual,onGps,onLimpar,erro}) {
  const [fotoFalhou,setFotoFalhou]=useState(false)
  return <article className="exp-detail" aria-label="Detalhes do local">
    <button className="exp-close" onClick={fechar} aria-label="Fechar detalhes">×</button>
    {l.foto && l.credito && !fotoFalhou ? <>
      <img src={l.foto} alt={l.vistaAerea ? "Vista aérea do endereço de " + l.nome : l.nome} onError={()=>setFotoFalhou(true)} loading="lazy"/>
      {!l.credito.pagina ? <small className="exp-photo-credit">Foto selecionada pela equipe</small> :
      <small className="exp-photo-credit">{l.vistaAerea ? 'Vista aérea do endereço' : 'Foto'} · {l.credito.autor} · <a href={l.credito.pagina}>{l.credito.fonte || 'Wikimedia Commons'}</a>{l.credito.urlLicenca && <> · <a href={l.credito.urlLicenca}>{l.credito.licenca}</a></>}</small>}
    </> : <small className="exp-photo-credit">Foto do local indisponível.</small>}
    <span className="exp-tag">{CATEGORIAS[l.cat]}</span><h3 tabIndex={-1}>{l.nome}</h3>
    {l.distancia!=null&&<strong className="exp-distance">{km(l.distancia)} em linha reta</strong>}
    {l.descricao&&<p>{l.descricao}</p>}
    {l.bairro&&<p>{l.bairro}</p>}
    {l.tipo&&<p>{l.tipo}{l.preco&&` · Faixa de preço: ${l.preco}`}</p>}
    {l.proximoA&&<p>Próximo a: {l.proximoA}</p>}
    <div className="exp-hours"><h4>Horário de funcionamento</h4>
      <p>{l.horario || 'Horário a confirmar.'}</p>
      {l.fonteHorario && <small><a href={l.fonteHorario}>Fonte do horário</a></small>}
    </div>
    {temCoordenadas(l)&&<div className="exp-route-panel"><h4>Como chegar</h4>{origem?<><button type="button" className="exp-route-primary" disabled={carregando} onClick={()=>onRota(l)}>{carregando?'Calculando rota…':'Traçar rota de carro'}</button><button type="button" className="exp-route-secondary" onClick={onManual}>Alterar ponto de partida</button></>:<><p>Escolha de onde vai sair.</p><button type="button" className="exp-route-primary" onClick={onGps}>Usar minha localização</button><button type="button" className="exp-route-secondary" onClick={onManual}>Marcar partida no mapa</button></>}{rota&&<div className="exp-route-result"><strong>{km(rota.distancia)} · {rota.minutos} min de carro</strong><small>Estimativa pelas ruas, sem trânsito em tempo real.</small><button type="button" className="exp-route-secondary" onClick={onLimpar}>Remover rota</button></div>}{erro&&<p role="alert" className="exp-notice">{erro}</p>}</div>}
    {!temCoordenadas(l)&&<p className="exp-notice">Sem localização cadastrada. Disponível na lista, sem marcador no mapa.</p>}
  </article>
}
function posicionarBalao(item) {
  const r = item.getBoundingClientRect()
  const tela = document.documentElement.clientWidth || window.innerWidth
  const margem = 8
  const ponta = 10
  const largura = Math.min(248, tela - 2 * margem, (window.innerHeight - 2 * margem) * 16 / 9)
  const altura = largura * 9 / 16
  const limitar = (valor, min, max) => Math.max(min, Math.min(valor, max))
  const centroX = r.left + r.width / 2
  const centroY = r.top + r.height / 2
  let lado, esquerda, topo, ancora

  if (r.right + ponta + largura <= tela - margem) {
    lado = 'direita'
    esquerda = r.right + ponta
    topo = limitar(centroY - altura / 2, margem, window.innerHeight - altura - margem)
    ancora = limitar(centroY - topo, 18, altura - 18)
  } else {
    const abaixo = window.innerHeight - r.bottom - margem
    lado = abaixo >= altura + ponta || abaixo >= r.top - margem ? 'abaixo' : 'acima'
    esquerda = limitar(centroX - largura / 2, margem, tela - largura - margem)
    const y = lado === 'abaixo' ? r.bottom + ponta : r.top - ponta - altura
    topo = limitar(y, margem, window.innerHeight - altura - margem)
    ancora = limitar(centroX - esquerda, 18, largura - 18)
  }
  return { lado, estilo: { left: esquerda, top: topo, width: largura, '--ancora': ancora + 'px', '--ponta': ponta + 'px' } }
}

function ResultadoLocal({ local: l, selecionado, selecionar }) {
  const [posicao, setPosicao] = useState(null)
  const [visivel, setVisivel] = useState(false)
  const espera = useRef(null)
  const remocao = useRef(null)
  const fechar = useCallback(() => {
    clearTimeout(espera.current)
    setVisivel(false)
    clearTimeout(remocao.current)
    remocao.current = setTimeout(() => {
      remocao.current = null
      setPosicao(null)
    }, 100)
  }, [])
  useEffect(() => () => {
    clearTimeout(espera.current)
    clearTimeout(remocao.current)
  }, [])
  useEffect(() => {
    if (!posicao) return
    window.addEventListener('scroll', fechar, true)
    window.addEventListener('resize', fechar)
    return () => {
      window.removeEventListener('scroll', fechar, true)
      window.removeEventListener('resize', fechar)
    }
  }, [posicao, fechar])

  function abrir(evento) {
    if (evento.pointerType !== 'mouse' || !l.foto) return
    const item = evento.currentTarget
    clearTimeout(espera.current)
    espera.current = setTimeout(() => {
      setPosicao(posicionarBalao(item))
    }, 600)
  }
  return (
    <div className="exp-resultado" onPointerEnter={abrir} onPointerLeave={fechar}
      onPointerCancel={fechar} onKeyDown={e => { if (e.key === 'Escape') fechar() }}>
      <button type="button" className="exp-place" aria-pressed={selecionado}
        onClick={() => { fechar(); selecionar(l) }}>
        <span className="exp-place-icon" aria-hidden="true">
          <svg focusable="false"><use href={simboloDaCategoria(l.cat)} /></svg>
        </span>
        <span className="exp-place-copy"><strong>{l.nome}</strong>
          <small>{CATEGORIAS[l.cat]}{l.bairro && ` · ${l.bairro}`}</small></span>
        {l.distancia != null && <span className="exp-distance">{km(l.distancia)}</span>}
      </button>
      {posicao && l.foto && createPortal(
        <div className="exp-previa" style={posicao.estilo} data-lado={posicao.lado}
          data-visivel={visivel} aria-hidden={visivel ? undefined : true} onPointerLeave={fechar}>
          <img src={l.foto} alt={(l.vistaAerea ? 'Vista aérea do endereço de ' : 'Prévia de ') + l.nome} draggable={false}
            onLoad={() => { if (remocao.current === null) setVisivel(true) }} onError={fechar} />
          {l.vistaAerea && <small className="exp-previa-legenda">Vista aérea · {l.credito.fonte}</small>}
        </div>,
        document.body,
      )}
    </div>
  )
}

export default function ExplorarMapa(){
  const [dados,setDados]=useState([])
  const [estado,setEstado]=useState('carregando')
  const [tentativa,setTentativa]=useState(0)
  const [origem,setOrigem]=useState(null),[alvo,setAlvo]=useState(null),[ajuste,setAjuste]=useState(0),[cat,setCat]=useState('todos'),[busca,setBusca]=useState(''),[id,setId]=useState(null),[gps,setGps]=useState(false),[erro,setErro]=useState('')
  const [rota,setRota]=useState(null),[calculando,setCalculando]=useState(false),[erroRota,setErroRota]=useState(''),[escolhendo,setEscolhendo]=useState(false)
  const painel = useRef(null)
  const origemDaSelecao = useRef(null)
  const pedidoRota=useRef(null)
  function limparRota(){pedidoRota.current?.abort();pedidoRota.current=null;setRota(null);setCalculando(false);setErroRota('')}
  function marcarOrigem(){limparRota();setEscolhendo(true)}
  function definirOrigem(p){setOrigem(p);setEscolhendo(false);limparRota()}
  async function tracar(l){
    if(!origem||!temCoordenadas(l))return
    limparRota();const c=new AbortController();pedidoRota.current=c;setCalculando(true)
    try{const resultado=await consultarRota(origem,l,c.signal);if(!c.signal.aborted)setRota(resultado)}
    catch{if(!c.signal.aborted)setErroRota('Não foi possível calcular a rota pelas ruas. Tente novamente ou altere a partida.')}
    finally{if(pedidoRota.current===c){pedidoRota.current=null;setCalculando(false)}}
  }
  useEffect(()=>{return()=>pedidoRota.current?.abort()},[])
  const ativo=useRef(false)
  useEffect(()=>{ativo.current=true;return()=>{ativo.current=false}},[])
  useEffect(()=>{
    const c = new AbortController()
    carregarMapa(c.signal).then(locais => {
      if (c.signal.aborted) return
      setDados(locais)
      setEstado('pronto')
      setAjuste(n => n + 1)
    }).catch(() => { if (!c.signal.aborted) setEstado('erro') })
    return () => c.abort()
  },[tentativa])
  const visiveis=useMemo(()=>filtrar(dados,{origem,cat,busca}),[dados,origem,cat,busca])
  const pontos=useMemo(()=>visiveis.filter(temCoordenadas),[visiveis])
  const semLocal=visiveis.filter(l=>!temCoordenadas(l))
  const selecionado=visiveis.find(l=>l.id===id)
  useEffect(() => {
    if (!id || !painel.current) return
    painel.current.scrollTop = 0
    if (origemDaSelecao.current === 'lista') {
      painel.current.querySelector('.exp-detail h3')?.focus()
    }
  }, [id])
  function selecionar(local, voar = true) {
    origemDaSelecao.current = voar ? 'lista' : 'mapa'
    if (id !== local.id) {
      limparRota()
      setEscolhendo(false)
    }
    setId(local.id)
    if (voar && temCoordenadas(local)) setAlvo(local)
  }
  function limpar(){limparRota();setEscolhendo(false);setCat('todos');setBusca('');setId(null);setAlvo(null);setAjuste(n=>n+1)}
  function localizar(){
    if(!navigator.geolocation){setErro('Localização indisponível neste navegador.');return}
    setGps(true);setErro('')
    navigator.geolocation.getCurrentPosition(p=>{if(!ativo.current)return;setGps(false);definirOrigem({lat:p.coords.latitude,lng:p.coords.longitude,gps:true})},()=>{if(!ativo.current)return;setGps(false);setErro('Não foi possível acessar sua localização. Todos os locais continuam disponíveis.')},{timeout:12000,maximumAge:30000,enableHighAccuracy:false})
  }
  const marcadores = useMemo(() => pontos.map(l => marcador(l, l.id === id)), [pontos, id])

  function lista(locais) {
    return locais.map(l => <ResultadoLocal key={l.id} local={l} selecionado={id === l.id} selecionar={selecionar} />)
  }
  return <section className="exp-page" aria-label="Explorar pontos de interesse">
    <div className="exp-toolbar">
      <label className="exp-search"><span className="map-sr">Buscar um lugar</span>
        <input type="search" placeholder="Busque por lugar, bairro ou categoria" value={busca}
          onChange={e=>{setBusca(e.target.value);setId(null);limparRota();setEscolhendo(false)}}/>
      </label>
      <button className="exp-reset" onClick={limpar}>Ver todos os locais</button>
      <button type="button" className="exp-locate" onClick={localizar} disabled={gps}>
        {gps ? 'Localizando…' : origem ? 'Atualizar minha localização' : 'Usar minha localização'}
      </button>
      {origem && <button className="exp-reset" onClick={()=>{setOrigem(null);limparRota();setEscolhendo(false)}}>Remover localização</button>}
    </div>
    <div className="exp-cats" aria-label="Categorias">{Object.entries(CATEGORIAS).filter(([key])=>key==='todos'||dados.some(l=>l.cats.includes(key))).map(([key,label])=><button type="button" key={key} aria-pressed={cat===key} onClick={()=>{setCat(key);setId(null);setAlvo(null);limparRota();setEscolhendo(false);setAjuste(n=>n+1)}}>{label}</button>)}</div>
    {erro&&<p role="alert" className="exp-notice">{erro}</p>}{estado==='carregando'&&<p role="status" className="exp-notice">Carregando locais…</p>}
    {estado==='erro'&&<p role="alert" className="exp-notice">Não foi possível carregar os locais. <button onClick={()=>{setEstado('carregando');setTentativa(n=>n+1)}}>Tentar novamente</button></p>}
    {escolhendo&&<p role="status" className="exp-notice">Clique em um ponto livre do mapa para escolher a partida. <button type="button" onClick={()=>setEscolhendo(false)}>Cancelar</button></p>}
    <div className="exp-grid">
      <div className="exp-map-wrap"><MapContainer center={CENTRO} zoom={12} zoomAnimation={false} minZoom={9} maxZoom={19} className="exp-map" scrollWheelZoom={true} aria-label="Mapa interativo de Jaboatão">
        <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'/>
        <Controles pontos={pontos} alvo={alvo} ajuste={ajuste} rota={rota} escolhendo={escolhendo} onOrigem={definirOrigem}/>
        {rota&&<><Polyline positions={rota.linha} pathOptions={{color:"#fff",weight:9,opacity:.9}}/><Polyline positions={rota.linha} pathOptions={{color:"#087f70",weight:5,opacity:1}}/></>}
        {origem&&<Marker position={pos(origem)} icon={gpsIcon}><Popup>{origem.gps?"Sua localização":"Ponto de partida escolhido"}</Popup></Marker>}
        {pontos.map((l,i)=><Marker key={l.id} position={pos(l)} title={l.nome} icon={marcadores[i]} zIndexOffset={l.id === id ? 1000 : 0} eventHandlers={{click:()=>selecionar(l,false)}}><Popup><strong>{l.nome}</strong><br/>{CATEGORIAS[l.cat]}{l.distancia!=null&&` · ${km(l.distancia)}`}</Popup></Marker>)}
      </MapContainer><div className="exp-map-caption">{origem?'Distâncias em linha reta do ponto de partida. Nenhum ponto é excluído pela distância.':'Ative o GPS para ver distâncias sem ocultar nenhum local.'} {pontos.length} pontos no mapa.</div></div>
      <aside ref={painel} className="exp-side">
        {selecionado&&<Detalhes key={selecionado.id} local={selecionado} fechar={()=>{setId(null);limparRota();setEscolhendo(false)}} origem={origem} rota={rota} carregando={calculando} onRota={tracar} onManual={marcarOrigem} onGps={localizar} onLimpar={limparRota} erro={erroRota}/>}
        <h2 className="exp-results-title">Locais encontrados <span>{visiveis.length}</span></h2>{estado==='pronto'&&visiveis.length===0&&<p>Nenhum local corresponde ao filtro. Altere a busca ou a categoria.</p>}
        <div className="exp-list">{lista(pontos)}{semLocal.length>0&&<><h4 className="exp-list-heading">Sem localização cadastrada ({semLocal.length})</h4>{lista(semLocal)}</>}</div>
      </aside>
    </div>
    <p className="exp-source">Locais de Jaboatão dos Guararapes · © <a href="https://www.openstreetmap.org/copyright">Colaboradores do OpenStreetMap (ODbL)</a>. As posições representam os locais mapeados e podem variar dentro de uma área.</p>
  </section>
}
