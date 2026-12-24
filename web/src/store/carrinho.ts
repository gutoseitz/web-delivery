import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Cupom, ItemCarrinho } from '@comum/tipos.ts'

interface Carrinho {
  itens: ItemCarrinho[]
  cupom: Cupom | null
  aberto: boolean
  adicionar(item: Omit<ItemCarrinho, 'id'>): void
  mudarQuantidade(id: string, quantidade: number): void
  definirCupom(cupom: Cupom | null): void
  abrir(aberto: boolean): void
  esvaziar(): void
}

const marcadas = (escolhas: ItemCarrinho['escolhas'] = {}) =>
  Object.entries(escolhas).flatMap(([g, ids]) => ids.map((id) => `${g}:${id}`)).sort().join()

/** Mesmo produto montado do mesmo jeito: vira uma linha só, com a quantidade somada. */
export const mesmoItem = (a: Omit<ItemCarrinho, 'id'>, b: Omit<ItemCarrinho, 'id'>) =>
  a.produtoId === b.produtoId && marcadas(a.escolhas) === marcadas(b.escolhas) && a.observacao === b.observacao &&
  [...a.semIngredientes].sort().join() === [...b.semIngredientes].sort().join() &&
  [...a.adicionais].sort().join() === [...b.adicionais].sort().join()

const CHAVE = 'web-delivery:carrinho'

export const useCarrinho = create<Carrinho>()(
  persist(
    (set) => ({
      itens: [],
      cupom: null,
      aberto: false,
      adicionar: (novo) => set((s) => {
        const existente = s.itens.find((i) => mesmoItem(i, novo))
        return {
          itens: existente
            ? s.itens.map((i) => (i === existente ? { ...i, quantidade: i.quantidade + novo.quantidade } : i))
            : [...s.itens, { ...novo, id: crypto.randomUUID() }],
        }
      }),
      mudarQuantidade: (id, quantidade) => set((s) => ({
        itens: quantidade <= 0
          ? s.itens.filter((i) => i.id !== id)
          : s.itens.map((i) => (i.id === id ? { ...i, quantidade } : i)),
      })),
      definirCupom: (cupom) => set({ cupom }),
      abrir: (aberto) => set({ aberto }),
      esvaziar: () => set({ itens: [], cupom: null }),
    }),
    { name: CHAVE, version: 2,
      partialize: ({ itens, cupom }) => ({ itens, cupom }),
      // Na v1 o cupom era só o código.
      migrate: (gravado) => ({ ...(gravado as Carrinho), cupom: null }),
    },
  ),
)

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === CHAVE) void useCarrinho.persist.rehydrate()
  })
}
