import { montarCatalogo, temCoordenadas } from './explorar-dados'

export async function carregarMapa(signal) {
  const resposta = await fetch(import.meta.env.BASE_URL + 'dados/locais-jaboatao.json', { signal })
  if (!resposta.ok) throw new Error('Falha ao baixar os locais.')
  const dados = await resposta.json()
  const ids = new Set()
  if (dados?.municipio !== '2607901' || !Array.isArray(dados.locais) || !dados.locais.length ||
      !dados.locais.every(l => {
        if (!l || !/^(node|way|relation)\/[1-9]\d*$/.test(l.id) || ids.has(l.id) ||
            typeof l.nome !== 'string' || !l.nome.trim() || !temCoordenadas(l) ||
            !Array.isArray(l.tags) || !l.tags.every(t => typeof t === 'string')) return false
        ids.add(l.id)
        return true
      })) throw new Error('Catálogo municipal inválido.')
  return montarCatalogo(dados.locais, [])
}
