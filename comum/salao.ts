import type { Centavos, Comanda, FormaPagamento, Movimento, Papel } from './tipos.ts'

export const NOME_PAPEL: Record<Papel, string> = { dono: 'Dono', caixa: 'Caixa', garcom: 'Garçom' }
export const NOME_FORMA: Record<FormaPagamento, string> = { pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro' }

/** Com `descontoPercentual`, o valor em reais é recalculado a partir do consumo. A taxa de serviço incide sobre o consumo já com desconto. */
export function calcularConta(c: { subtotal: Centavos; desconto: Centavos; descontoPercentual: number; taxaPercentual: number; pago: Centavos }) {
  const desconto = c.descontoPercentual > 0 ? Math.round((c.subtotal * c.descontoPercentual) / 100) : Math.min(c.desconto, c.subtotal)
  const taxa = Math.round(((c.subtotal - desconto) * c.taxaPercentual) / 100)
  const total = c.subtotal - desconto + taxa
  return { desconto, taxa, total, restante: total - c.pago }
}

export const subtotalComanda = (pedidos: Comanda['pedidos']) =>
  pedidos.reduce((s, p) => (p.status === 'cancelado' ? s : s + p.total), 0)

/** Dinheiro que deveria estar na gaveta. */
export const dinheiroEsperado = (fundo: Centavos, movimentos: Pick<Movimento, 'tipo' | 'forma' | 'valor'>[]) =>
  movimentos.reduce((s, m) => (m.forma !== 'dinheiro' ? s : m.tipo === 'sangria' ? s - m.valor : s + m.valor), fundo)

export const totalPorForma = (movimentos: Pick<Movimento, 'tipo' | 'forma' | 'valor'>[]) => {
  const total: Record<FormaPagamento, Centavos> = { pix: 0, cartao: 0, dinheiro: 0 }
  for (const m of movimentos) if (m.tipo === 'venda') total[m.forma] += m.valor
  return total
}
