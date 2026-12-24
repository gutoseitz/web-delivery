import { ADICIONAIS } from './cardapio.ts'
import type { Cupom, FormaEntrega, ItemCarrinho, Produto, Totais } from './tipos.ts'
import { reais } from './dinheiro.ts'

export function precoUnitario(produto: Produto, adicionais: string[]): number {
  return ADICIONAIS.filter((a) => adicionais.includes(a.id)).reduce((s, a) => s + a.preco, produto.preco)
}

export function calcularSubtotal(itens: ItemCarrinho[], produtos: Produto[]): number {
  return itens.reduce((soma, item) => {
    const produto = produtos.find((p) => p.id === item.produtoId)
    return produto ? soma + precoUnitario(produto, item.adicionais) * item.quantidade : soma
  }, 0)
}

/** AAAA-MM-DD no fuso indicado, ou no do aparelho. O formato sueco já é esse. */
export const hojeISO = (d = new Date(), fuso?: string) => d.toLocaleDateString('sv-SE', { timeZone: fuso })

export interface ContextoCupom {
  subtotal: number
  entrega: FormaEntrega
  pedidosAnteriores: number
  hoje?: string
}

/** Devolve o motivo da recusa, ou null quando o cupom vale. */
export function recusaCupom(cupom: Cupom | undefined, ctx: ContextoCupom): string | null {
  if (!cupom || !cupom.ativo) return 'Esse cupom não existe ou foi desativado.'
  if (cupom.validade && cupom.validade < (ctx.hoje ?? hojeISO())) return 'Esse cupom venceu.'
  if (ctx.subtotal < cupom.minimo) return `Esse cupom vale para pedidos a partir de ${reais(cupom.minimo)}.`
  if (cupom.soPrimeiroPedido && ctx.pedidosAnteriores > 0) return 'Esse cupom é só para o primeiro pedido.'
  if (cupom.tipo === 'frete' && ctx.entrega === 'retirada') return 'Na retirada o frete já é grátis.'
  return null
}

export function calcularTotais(subtotal: number, freteLoja: number, entrega: FormaEntrega, cupom?: Cupom): Totais {
  const frete = entrega === 'entrega' ? freteLoja : 0
  let desconto = 0
  if (cupom?.tipo === 'percentual') desconto = Math.round((subtotal * cupom.valor) / 100)
  if (cupom?.tipo === 'valor') desconto = Math.min(cupom.valor, subtotal)
  if (cupom?.tipo === 'frete') desconto = frete
  return { subtotal, frete, desconto, total: subtotal + frete - desconto }
}

export function descreverCupom(c: Cupom): string {
  if (c.tipo === 'percentual') return `${c.valor}% de desconto`
  if (c.tipo === 'valor') return `${reais(c.valor)} de desconto`
  return 'Frete grátis'
}
