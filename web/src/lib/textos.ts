import { ADICIONAIS } from '@comum/cardapio.ts'
import { escolhasDoItem } from '@comum/precos.ts'
import type { Endereco, GrupoOpcoes, ItemCarrinho, Pedido, Produto } from '@comum/tipos.ts'
import { NOME_FORMA } from '@comum/salao.ts'
import { reais } from '@comum/dinheiro.ts'

export const textoEndereco = (e: Endereco) => `${e.rua}, ${e.numero}, ${e.bairro}${e.complemento ? ` (${e.complemento})` : ''}`

export const textoPagamento = (p: Pedido) => (p.pagamento ? NOME_FORMA[p.pagamento] : 'Na conta') + (p.trocoPara ? `, troco para ${reais(p.trocoPara)}` : '')

export function detalhesItem(item: ItemCarrinho, produto: Produto, grupos: GrupoOpcoes[]): string {
  const sem = (produto.ingredientes ?? []).filter((i) => item.semIngredientes.includes(i.id)).map((i) => `sem ${i.nome.toLowerCase()}`)
  const com = ADICIONAIS.filter((a) => item.adicionais.includes(a.id)).map((a) => `mais ${a.nome.toLowerCase()}`)
  const escolhas = escolhasDoItem(produto, item.escolhas, grupos)
    .filter((e) => e.marcadas.length > 0)
    .map((e) => `${e.grupo.nome.toLowerCase()}: ${e.marcadas.map((o) => o.nome.toLowerCase()).join(' e ')}`)
  return [...escolhas, ...sem, ...com, item.observacao].filter(Boolean).join(', ')
}
