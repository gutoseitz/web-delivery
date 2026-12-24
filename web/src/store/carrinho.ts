import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ItemCarrinho } from '../types'

interface Carrinho {
  itens: ItemCarrinho[]
  cupom: string | null
  aberto: boolean
  adicionar(item: Omit<ItemCarrinho, 'id'>): void
  mudarQuantidade(id: string, quantidade: number): void
  definirCupom(codigo: string | null): void
  abrir(aberto: boolean): void
  esvaziar(): void
}

const igual = (a: Omit<ItemCarrinho, 'id'>, b: Omit<ItemCarrinho, 'id'>) =>
  a.produtoId === b.produtoId && a.observacao === b.observacao &&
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
        const existente = s.itens.find((i) => igual(i, novo))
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
    { name: CHAVE, version: 1, partialize: ({ itens, cupom }) => ({ itens, cupom }) },
  ),
)

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === CHAVE) void useCarrinho.persist.rehydrate()
  })
}
