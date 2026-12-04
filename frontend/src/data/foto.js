import { tamanhoMaximoFoto } from '../../../src/foto.mjs'

export async function prepararFoto(arquivo) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type))
    throw new Error('Escolha uma imagem JPG, PNG ou WebP.')
  if (arquivo.size > 8 * 1024 * 1024) throw new Error('Escolha um arquivo de até 8 MiB.')

  const url = URL.createObjectURL(arquivo)
  try {
    const imagem = new Image()
    imagem.src = url
    await imagem.decode()
    const lado = Math.min(imagem.naturalWidth, imagem.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = Math.min(384, lado)
    const contexto = canvas.getContext('2d')
    contexto.fillStyle = '#e6f3ef'
    contexto.fillRect(0, 0, canvas.width, canvas.height)
    contexto.drawImage(imagem, (imagem.naturalWidth - lado) / 2, (imagem.naturalHeight - lado) / 2,
      lado, lado, 0, 0, canvas.width, canvas.height)
    const foto = canvas.toDataURL('image/jpeg', 0.82)
    if (!foto.startsWith('data:image/jpeg;') || atob(foto.split(',')[1]).length > tamanhoMaximoFoto)
      throw new Error()
    return foto
  } catch {
    throw new Error('Não foi possível ler essa imagem. Escolha outro arquivo.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
