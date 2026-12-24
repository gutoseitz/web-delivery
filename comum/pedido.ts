import { ADICIONAIS } from './cardapio.ts'
import { reais } from './dinheiro.ts'
import { calcularSubtotal, calcularTotais, escolhasDoItem, precoUnitario, recusaCupom } from './precos.ts'
import type { ConfigLoja, Cupom, GrupoOpcoes, ItemPedido, NovoPedido, Produto, Resultado, Totais } from './tipos.ts'

interface Contexto {
  loja: ConfigLoja
  aberta: boolean
  produtos: Produto[]
  grupos: GrupoOpcoes[]
  cupom?: Cupom
  pedidosAnteriores: number
  hoje?: string
}

/** Confere o pedido contra o cardápio atual e calcula tudo de novo, sem confiar no que veio da tela. */
export function montarPedido(novo: Omit<NovoPedido, 'pagamento'>, ctx: Contexto): Resultado<Totais & { itens: ItemPedido[] }> {
  const recusar = (erro: string) => ({ ok: false as const, erro })
  if (!ctx.loja.modulos.delivery && novo.entrega !== 'local') return recusar('A loja não está recebendo pedidos pelo site.')
  if (!ctx.aberta && novo.entrega !== 'local') return recusar('A loja está fechada agora. Seu carrinho fica guardado.')
  if (novo.itens.length === 0) return recusar('Seu carrinho está vazio.')

  const itens: ItemPedido[] = []
  for (const item of novo.itens) {
    const produto = ctx.produtos.find((p) => p.id === item.produtoId)
    if (!produto) return recusar('Um item saiu do cardápio. Remova do carrinho para continuar.')
    if (!produto.disponivel) return recusar(`${produto.nome} acabou. Remova do carrinho para continuar.`)
    const montavel = produto.figura === 'burger'
    const removiveis = (produto.ingredientes ?? []).filter((i) => i.removivel)
    if (item.semIngredientes.some((id) => !removiveis.some((i) => i.id === id)) ||
        item.adicionais.some((id) => !montavel || !ADICIONAIS.some((a) => a.id === id)))
      return recusar(`As opções de ${produto.nome} mudaram. Remova do carrinho e monte de novo.`)
    const escolhas = escolhasDoItem(produto, item.escolhas, ctx.grupos)
    // Cada opção enviada precisa existir em um grupo deste produto; repetida ou desconhecida não passa.
    const enviadas = Object.values(item.escolhas ?? {}).flat().length
    if (enviadas !== escolhas.reduce((n, e) => n + e.marcadas.length, 0))
      return recusar(`As opções de ${produto.nome} mudaram. Remova do carrinho e monte de novo.`)
    for (const { grupo, marcadas } of escolhas) {
      if (marcadas.length < grupo.minimo) return recusar(`Falta escolher ${grupo.nome.toLowerCase()} em ${produto.nome}. Remova do carrinho e monte de novo.`)
      if (marcadas.length > grupo.maximo) return recusar(`${produto.nome} aceita até ${grupo.maximo} em ${grupo.nome.toLowerCase()}.`)
    }
    itens.push({
      nome: produto.nome,
      quantidade: item.quantidade,
      precoUnitario: precoUnitario(produto, item, ctx.grupos),
      sem: removiveis.filter((i) => item.semIngredientes.includes(i.id)).map((i) => i.nome),
      com: ADICIONAIS.filter((a) => item.adicionais.includes(a.id)).map((a) => a.nome),
      escolhas: escolhas.filter((e) => e.marcadas.length > 0).map((e) => ({ grupo: e.grupo.nome, opcoes: e.marcadas.map((o) => o.nome) })),
      observacao: item.observacao,
    })
  }

  const subtotal = calcularSubtotal(novo.itens, ctx.produtos, ctx.grupos)
  if (novo.codigoCupom) {
    const recusa = recusaCupom(ctx.cupom, { subtotal, entrega: novo.entrega, pedidosAnteriores: ctx.pedidosAnteriores, hoje: ctx.hoje })
    if (recusa) return recusar(recusa)
  }
  const totais = calcularTotais(subtotal, ctx.loja.frete, novo.entrega, novo.codigoCupom ? ctx.cupom : undefined)
  if (totais.total !== novo.totalEsperado) return recusar(`Os preços mudaram. O total agora é ${reais(totais.total)}. Confira e envie de novo.`)
  if (novo.trocoPara !== undefined && novo.trocoPara < totais.total) return recusar('O valor para troco é menor que o total do pedido.')
  return { ok: true, valor: { ...totais, itens } }
}
