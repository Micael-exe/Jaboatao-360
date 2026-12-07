const commons = 'https://commons.wikimedia.org/w/api.php'
const wikidata = 'https://www.wikidata.org/w/api.php'

// Vínculo conferido na descrição da própria fotografia para o catálogo inicial.
const arquivosConferidos = new Map([
  ['way/549249466', 'Praia de Candeias.jpg'],
  ['way/152294615', '2026-08-08 Shopping Guararapes, Pernambuco, Brasil.jpg'],
])
const normalizar = titulo => titulo.replace(/^File:/i, '').replaceAll('_', ' ').normalize('NFC')
const arquivoFoto = titulo => typeof titulo === 'string' && /\.(jpe?g|png|webp)$/i.test(titulo) &&
  !/(?:^|[ _-])(?:logo|flag|brasão|bandeira|map|mapa)(?:[ _.\-]|$)/i.test(normalizar(titulo))

function texto(s) {
  return (s ?? '').replace(/<[^>]*>/g, '').replaceAll('&amp;', '&').replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'").replaceAll('&nbsp;', ' ').trim()
}

export function creditoDaPagina(pagina) {
  const info = pagina.imageinfo?.[0]
  if (!info || !arquivoFoto(pagina.title) || !['image/jpeg','image/png','image/webp'].includes(info.mime)) return null
  const meta = info.extmetadata ?? {}
  const autor = texto(meta.Artist?.value)
  const licenca = texto(meta.LicenseShortName?.value)
  const urlLicenca = meta.LicenseUrl?.value || (licenca === 'Public domain'
    ? 'https://creativecommons.org/publicdomain/mark/1.0/' : '')
  if (!autor || !/^(CC (BY(-SA)? [\d.]+|0)|CC0|Public domain)$/i.test(licenca) ||
      !/^https?:\/\/creativecommons\.org\/(licenses\/(by|by-sa)\/|publicdomain\/)/i.test(urlLicenca)) return null
  const foto = info.thumburl || info.url
  if (!/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(foto) ||
      !/^https:\/\/commons\.wikimedia\.org\/wiki\//.test(info.descriptionurl)) return null
  return { foto, credito: { autor, licenca, urlLicenca: urlLicenca.replace(/^http:/, 'https:'), pagina: info.descriptionurl } }
}

async function lotes(valores, executar) {
  const unicos = [...new Set(valores)]
  for (let i = 0; i < unicos.length; i += 40) await executar(unicos.slice(i, i + 40))
}

export async function anexarFotos(registros, consultar) {
  const arquivos = new Map(), itens = new Map()
  for (const { local, tags } of registros) {
    const direto = tags.wikimedia_commons
    if (/^File:/i.test(direto) && arquivoFoto(direto)) arquivos.set(local.id, normalizar(direto))
    else if (arquivosConferidos.has(local.id)) arquivos.set(local.id, arquivosConferidos.get(local.id))
    else if (/^Q[1-9]\d*$/.test(tags.wikidata)) itens.set(local.id, tags.wikidata)
  }
  const porItem = new Map()
  await lotes(itens.values(), async ids => {
    const params = new URLSearchParams({ action:'wbgetentities', ids:ids.join('|'), props:'claims', format:'json' })
    const dados = await consultar(wikidata + '?' + params)
    if (!dados.entities) throw new Error('Resposta incompleta do Wikidata.')
    for (const entidade of Object.values(dados.entities)) {
      const fotos = (entidade.claims?.P18 || []).filter(c => c.rank !== 'deprecated')
      const preferidas = fotos.filter(c => c.rank === 'preferred')
      const candidatas = [...new Set((preferidas.length ? preferidas : fotos)
        .map(c => c.mainsnak?.datavalue?.value).filter(arquivoFoto))]
      if (candidatas.length === 1) porItem.set(entidade.id, normalizar(candidatas[0]))
    }
  })
  for (const [id, item] of itens) if (porItem.has(item)) arquivos.set(id, porItem.get(item))
  const fotos = new Map()
  await lotes(arquivos.values(), async titulos => {
    const params = new URLSearchParams({ action:'query', format:'json', formatversion:'2',
      prop:'imageinfo', iiprop:'url|mime|extmetadata', iiurlwidth:'640', redirects:'1',
      titles:titulos.map(t => 'File:' + t).join('|') })
    const dados = await consultar(commons + '?' + params)
    if (!Array.isArray(dados.query?.pages)) throw new Error('Resposta incompleta do Commons.')
    for (const pagina of dados.query.pages) fotos.set(normalizar(pagina.title), creditoDaPagina(pagina))
    for (const nome of [...(dados.query.redirects ?? []), ...(dados.query.normalized ?? [])])
      fotos.set(normalizar(nome.from), fotos.get(normalizar(nome.to)))
  })
  for (const { local } of registros) Object.assign(local, fotos.get(arquivos.get(local.id)))
}
