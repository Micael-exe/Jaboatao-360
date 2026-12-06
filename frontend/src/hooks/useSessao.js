import { useSyncExternalStore } from 'react'
import { observar, snapshot } from '../data/banco'

export function useTipoUsuario() {
  return useSyncExternalStore(observar, () => snapshot()?.dados.conta.tipoUsuario)
}

export default function useSessao() {
  return useSyncExternalStore(observar, () => Boolean(snapshot()))
}
