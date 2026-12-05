import PaginaGuia from '../components/PaginaGuia'
import ExplorarMapa from '../mapa/ExplorarMapa'

export default function Mapa() {
  return (
    <PaginaGuia pagina="mapa" titulo="Mapa interativo"
      descricao="Encontre lugares em Jaboatão, consulte os detalhes e trace o caminho até eles.">
      <ExplorarMapa />
    </PaginaGuia>
  )
}
