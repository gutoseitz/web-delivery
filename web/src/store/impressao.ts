import { flushSync } from 'react-dom'
import { create } from 'zustand'
import type { Comanda, ContaFechada, Pedido } from '@comum/tipos.ts'

export type Papel = { tipo: 'cozinha'; pedido: Pedido } | { tipo: 'conta'; conta: Comanda | ContaFechada }

export const useImpressao = create<{ papel: Papel | null }>()(() => ({ papel: null }))

/** Desenha o papel e abre a impressão do navegador, que envia para a impressora escolhida. */
export function imprimir(papel: Papel) {
  flushSync(() => useImpressao.setState({ papel }))
  window.print()
}

// Depois de imprimir, a página volta a ser o que o navegador imprimiria.
window.addEventListener('afterprint', () => useImpressao.setState({ papel: null }))
