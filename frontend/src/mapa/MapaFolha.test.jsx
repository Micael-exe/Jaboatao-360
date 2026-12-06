import { render, fireEvent, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Map } from 'leaflet'
import MapaFolha from './MapaFolha'

it('aplica o zoom da roda do mouse no mapa do roteiro', async () => {
  const espiao = vi.spyOn(Map.prototype,'setView')
  try {
    const { container } = render(<MapaFolha />)
    const mapa = espiao.mock.contexts[0]
    const inicial = mapa.getZoom()
    expect(mapa.scrollWheelZoom.enabled()).toBe(true)
    fireEvent.wheel(container.querySelector('.map-folha'), { deltaY: -120, deltaMode: 0, clientX: 30, clientY: 30 })
    await waitFor(() => expect(mapa.getZoom()).toBeGreaterThan(inicial))
  } finally {
    espiao.mockRestore()
  }
})
