import { flushSync } from 'react-dom'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Comanda, ContaFechada, Pedido } from '@comum/tipos.ts'
import { useLoja } from './loja'

export type Papel = { tipo: 'cozinha'; pedido: Pedido } | { tipo: 'conta'; conta: Comanda | ContaFechada }

export const useImpressao = create<{ papel: Papel | null }>()(() => ({ papel: null }))

/** Desenha o papel e abre a impressão do navegador, que envia para a impressora escolhida. */
export function imprimir(papel: Papel) {
  flushSync(() => useImpressao.setState({ papel }))
  window.print()
}

// Depois de imprimir, a página volta a ser o que o navegador imprimiria.
window.addEventListener('afterprint', () => useImpressao.setState({ papel: null }))

const CHAVE = 'web-delivery:impressao'

/**
 * Impressão automática, ligada por aparelho. `ultimo` é o número do último pedido já tratado aqui:
 * como a numeração é sempre crescente, basta ele para não repetir nem perder pedido ao recarregar.
 */
export const useAutomatica = create<{ ligada: boolean; ultimo: number }>()(
  persist((): { ligada: boolean; ultimo: number } => ({ ligada: false, ultimo: 0 }), { name: CHAVE, version: 1 }),
)
window.addEventListener('storage', (e) => {
  if (e.key === CHAVE) void useAutomatica.persist.rehydrate()
})

const maiorNumero = () => Math.max(0, ...useLoja.getState().pedidos.map((p) => p.numero))

/** Vale dos próximos pedidos em diante; os que já estão na tela não são impressos. */
export const ligarAutomatica = (ligada: boolean) => useAutomatica.setState({ ligada, ultimo: maiorNumero() })

/** Espera o navegador terminar uma impressão antes de mandar a próxima. */
const imprimirEEsperar = (papel: Papel) => new Promise<void>((pronto) => {
  const fim = () => {
    clearTimeout(limite)
    window.removeEventListener('afterprint', fim)
    pronto()
  }
  const limite = setTimeout(fim, 30_000)
  window.addEventListener('afterprint', fim)
  // Sai do ciclo do React que nos chamou; dentro dele a comanda ainda não seria desenhada.
  setTimeout(() => imprimir(papel))
})

let ocupada = false

/** Imprime, um a um, os pedidos que chegaram e ainda não foram para a cozinha. */
export async function imprimirNovos(ativa: () => boolean) {
  if (ocupada) return
  ocupada = true
  try {
    while (ativa() && useAutomatica.getState().ligada) {
      // Alguém está imprimindo à mão: espera a vez.
      if (useImpressao.getState().papel) {
        await new Promise((r) => setTimeout(r, 500))
        continue
      }
      const { ultimo } = useAutomatica.getState()
      const proximo = useLoja.getState().pedidos.filter((p) => p.numero > ultimo).sort((a, b) => a.numero - b.numero)[0]
      if (!proximo) return
      // Marca antes de imprimir: se a página recarregar no meio, não sai em dobro.
      useAutomatica.setState({ ultimo: proximo.numero })
      if (proximo.status === 'recebido') await imprimirEEsperar({ tipo: 'cozinha', pedido: proximo })
    }
  } finally {
    ocupada = false
  }
}
