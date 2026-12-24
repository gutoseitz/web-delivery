import { ADICIONAIS } from '@comum/cardapio.ts'
import type { Endereco, ItemCarrinho, Pedido, Produto } from '@comum/tipos.ts'
import { reais } from '@comum/dinheiro.ts'

export const textoEndereco = (e: Endereco) => `${e.rua}, ${e.numero}, ${e.bairro}${e.complemento ? ` (${e.complemento})` : ''}`

const PAGAMENTO = { pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro' }
export const textoPagamento = (p: Pedido) => PAGAMENTO[p.pagamento] + (p.trocoPara ? `, troco para ${reais(p.trocoPara)}` : '')

export function detalhesItem(item: ItemCarrinho, produto: Produto): string {
  const sem = (produto.ingredientes ?? []).filter((i) => item.semIngredientes.includes(i.id)).map((i) => `sem ${i.nome.toLowerCase()}`)
  const com = ADICIONAIS.filter((a) => item.adicionais.includes(a.id)).map((a) => `mais ${a.nome.toLowerCase()}`)
  return [...sem, ...com, item.observacao].filter(Boolean).join(', ')
}
