import { describe, expect, it } from 'vitest'
import { CUPONS, GRUPOS, PRODUTOS } from '@comum/cardapio.ts'
import type { Cupom } from '@comum/tipos.ts'
import { lerReais } from '@comum/dinheiro.ts'
import { calcularSubtotal, calcularTotais, recusaCupom } from '@comum/precos.ts'
import { acaoStatus, proximoStatus } from '@comum/status.ts'

const cupom = (codigo: string) => CUPONS.find((c) => c.codigo === codigo)!
const ctx = { subtotal: 8000, entrega: 'entrega' as const, pedidosAnteriores: 0, hoje: '2026-06-10' }

describe('totais', () => {
  it('soma adicionais, opções e quantidade', () => {
    const item = { id: '1', produtoId: 'fagulha', quantidade: 2, semIngredientes: ['picles'], adicionais: ['mais-bacon'], escolhas: { molhos: ['barbecue'], acompanhamento: ['batata-p'] }, observacao: '' }
    expect(calcularSubtotal([item], PRODUTOS, GRUPOS)).toBe((2490 + 600 + 990) * 2)
  })
  it('aplica percentual só sobre os itens', () => {
    expect(calcularTotais(8000, 790, 'entrega', cupom('QUERO10'))).toEqual({ subtotal: 8000, frete: 790, desconto: 800, total: 7990 })
  })
  it('desconto em valor nunca passa do subtotal', () => {
    expect(calcularTotais(1000, 790, 'entrega', cupom('CHEGUEI')).total).toBe(790)
  })
  it('frete grátis zera a entrega e retirada não cobra frete', () => {
    expect(calcularTotais(8000, 790, 'entrega', cupom('FRETEZERO')).total).toBe(8000)
    expect(calcularTotais(8000, 790, 'retirada').total).toBe(8000)
  })
})

describe('cupons', () => {
  it('aceita cupom válido', () => expect(recusaCupom(cupom('CHEGUEI'), ctx)).toBeNull())
  it('recusa inexistente, inativo e abaixo do mínimo', () => {
    expect(recusaCupom(undefined, ctx)).toMatch(/não existe/)
    expect(recusaCupom({ ...cupom('QUERO10'), ativo: false }, ctx)).toMatch(/desativado/)
    expect(recusaCupom(cupom('CHEGUEI'), { ...ctx, subtotal: 4999 })).toMatch(/a partir de/)
  })
  it('recusa primeiro pedido para quem já comprou', () => {
    expect(recusaCupom(cupom('CHEGUEI'), { ...ctx, pedidosAnteriores: 1 })).toMatch(/primeiro pedido/)
  })
  it('vale até o último dia, inclusive', () => {
    const c: Cupom = { ...cupom('QUERO10'), validade: '2026-06-10' }
    expect(recusaCupom(c, ctx)).toBeNull()
    expect(recusaCupom(c, { ...ctx, hoje: '2026-06-11' })).toMatch(/venceu/)
  })
})

it('lê valores em reais', () => {
  expect(lerReais('24,90')).toBe(2490)
  expect(lerReais('R$ 1.234,50')).toBe(123450)
  expect(lerReais('24.9')).toBe(2490)
  expect(lerReais('abc')).toBeNull()
  expect(lerReais('-5')).toBeNull()
})

it('avança as etapas na ordem e para no fim', () => {
  expect(proximoStatus('recebido')).toBe('producao')
  expect(proximoStatus('concluido')).toBeNull()
  expect(proximoStatus('cancelado')).toBeNull()
  expect(acaoStatus('producao', 'retirada')).toBe('Pronto para retirada')
})
