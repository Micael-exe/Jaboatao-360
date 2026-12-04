const chave = 'j360_tema'
export const consultaTema = '(prefers-color-scheme: dark)'

export function temaInicial() {
  try {
    const salvo = localStorage.getItem(chave)
    if (salvo === 'escuro' || salvo === 'claro') return salvo
  } catch { /* Preferência do sistema se o armazenamento estiver bloqueado. */ }
  return window.matchMedia?.(consultaTema).matches ? 'escuro' : 'claro'
}

export function guardarTema(tema) {
  try { localStorage.setItem(chave, tema) } catch { /* Vale durante esta visita. */ }
}

export function aplicarTema(tema) {
  document.documentElement.dataset.tema = tema
}
