import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { ADICIONAIS, CUPONS, PRODUTOS } from '../config/cardapio'
import { LOJA_INICIAL } from '../config/loja'
import { calcularSubtotal, calcularTotais, precoUnitario, recusaCupom } from '../lib/precos'
import { gerarSal, hashSenha } from '../lib/senha'
import { proximoStatus } from '../lib/status'
import type {
  Cliente, ConfigLoja, Cupom, Endereco, FormaEntrega, FormaPagamento, ItemCarrinho, Pedido, Produto, StatusPedido,
} from '../types'

/**
 * Único ponto de acesso aos dados. Hoje grava no localStorage;
 * quando a API em Node existir, só as ações daqui passam a chamá-la.
 */
export interface NovoPedido {
  itens: ItemCarrinho[]
  entrega: FormaEntrega
  endereco?: Endereco
  pagamento: FormaPagamento
  trocoPara?: number
  codigoCupom?: string
}

type Resultado<T = undefined> = { ok: true; valor: T } | { ok: false; erro: string }

interface Estado {
  loja: ConfigLoja
  produtos: Produto[]
  cupons: Cupom[]
  pedidos: Pedido[]
  clientes: Cliente[]
  aberta: boolean
  clienteId: string | null
  donoLogado: boolean

  cadastrar(d: { nome: string; email: string; telefone: string; senha: string }): Promise<Resultado>
  entrar(email: string, senha: string): Promise<Resultado>
  sair(): void
  entrarDono(): void
  sairDono(): void

  fazerPedido(novo: NovoPedido): Resultado<Pedido>
  avancarPedido(id: string, de: StatusPedido): void
  cancelarPedido(id: string, quem: 'cliente' | 'dono'): void

  salvarLoja(loja: ConfigLoja): void
  definirAberta(aberta: boolean): void
  atualizarProduto(id: string, mudanca: Partial<Pick<Produto, 'preco' | 'disponivel'>>): void
  criarCupom(cupom: Cupom): Resultado
  alternarCupom(codigo: string): void
}

const CHAVE = 'web-delivery:loja'
const normalizarEmail = (e: string) => e.trim().toLowerCase()
export const normalizarCodigo = (c: string) => c.trim().toUpperCase()

const comStatus = (p: Pedido, status: StatusPedido): Pedido => ({
  ...p, status, historico: [...p.historico, { status, em: new Date().toISOString() }],
})

export const pedidosValidos = (pedidos: Pedido[], clienteId: string | null) =>
  pedidos.filter((p) => p.clienteId === clienteId && p.status !== 'cancelado').length

export const useLoja = create<Estado>()(
  persist(
    (set, get) => ({
      loja: LOJA_INICIAL,
      produtos: PRODUTOS,
      cupons: CUPONS,
      pedidos: [],
      clientes: [],
      aberta: true,
      clienteId: null,
      donoLogado: false,

      async cadastrar({ nome, email, telefone, senha }) {
        const e = normalizarEmail(email)
        const existe = () => get().clientes.some((c) => c.email === e)
        const erro = { ok: false as const, erro: 'Já existe uma conta com esse e-mail. Tente entrar.' }
        if (existe()) return erro
        const sal = gerarSal()
        const senhaHash = await hashSenha(senha, sal)
        if (existe()) return erro
        const cliente: Cliente = { id: crypto.randomUUID(), nome: nome.trim(), email: e, telefone: telefone.trim(), sal, senhaHash }
        set((s) => ({ clientes: [...s.clientes, cliente], clienteId: cliente.id }))
        return { ok: true, valor: undefined }
      },

      async entrar(email, senha) {
        const cliente = get().clientes.find((c) => c.email === normalizarEmail(email))
        if (!cliente || (await hashSenha(senha, cliente.sal)) !== cliente.senhaHash)
          return { ok: false, erro: 'E-mail ou senha não conferem.' }
        set({ clienteId: cliente.id })
        return { ok: true, valor: undefined }
      },
      sair: () => set({ clienteId: null }),
      entrarDono: () => set({ donoLogado: true }),
      sairDono: () => set({ donoLogado: false }),

      fazerPedido(novo) {
        const s = get()
        const cliente = s.clientes.find((c) => c.id === s.clienteId)
        if (!cliente) return { ok: false, erro: 'Entre na sua conta para fechar o pedido.' }
        if (!s.aberta) return { ok: false, erro: 'A loja está fechada agora. Seu carrinho fica guardado.' }
        if (novo.itens.length === 0) return { ok: false, erro: 'Seu carrinho está vazio.' }

        const linhas = novo.itens.map((item) => ({ item, produto: s.produtos.find((p) => p.id === item.produtoId) }))
        const fora = linhas.find((l) => !l.produto?.disponivel)
        if (fora) return { ok: false, erro: `${fora.produto?.nome ?? 'Um item'} acabou. Remova do carrinho para continuar.` }

        const subtotal = calcularSubtotal(novo.itens, s.produtos)
        let cupom: Cupom | undefined
        if (novo.codigoCupom) {
          cupom = s.cupons.find((c) => c.codigo === novo.codigoCupom)
          const recusa = recusaCupom(cupom, { subtotal, entrega: novo.entrega, pedidosAnteriores: pedidosValidos(s.pedidos, cliente.id) })
          if (recusa) return { ok: false, erro: recusa }
        }
        const totais = calcularTotais(subtotal, s.loja.frete, novo.entrega, cupom)
        if (novo.trocoPara !== undefined && novo.trocoPara < totais.total)
          return { ok: false, erro: 'O valor para troco é menor que o total do pedido.' }

        const agora = new Date().toISOString()
        const pedido: Pedido = {
          ...totais,
          id: crypto.randomUUID(),
          numero: Math.max(100, ...s.pedidos.map((p) => p.numero)) + 1,
          clienteId: cliente.id,
          clienteNome: cliente.nome,
          clienteTelefone: cliente.telefone,
          itens: linhas.map(({ item, produto }) => ({
            nome: produto!.nome,
            quantidade: item.quantidade,
            precoUnitario: precoUnitario(produto!, item.adicionais),
            sem: (produto!.ingredientes ?? []).filter((i) => item.semIngredientes.includes(i.id)).map((i) => i.nome),
            com: ADICIONAIS.filter((a) => item.adicionais.includes(a.id)).map((a) => a.nome),
            observacao: item.observacao,
          })),
          entrega: novo.entrega,
          endereco: novo.entrega === 'entrega' ? novo.endereco : undefined,
          pagamento: novo.pagamento,
          trocoPara: novo.trocoPara,
          cupom: cupom?.codigo,
          status: 'recebido',
          historico: [{ status: 'recebido', em: agora }],
        }
        set({
          pedidos: [pedido, ...s.pedidos],
          clientes: novo.endereco
            ? s.clientes.map((c) => (c.id === cliente.id ? { ...c, endereco: novo.endereco } : c))
            : s.clientes,
        })
        return { ok: true, valor: pedido }
      },

      // `de` evita pular etapa se o botão for clicado duas vezes ou em duas abas.
      avancarPedido: (id, de) => set((s) => ({
        pedidos: s.pedidos.map((p) => {
          const proximo = proximoStatus(p.status)
          return p.id === id && p.status === de && proximo ? comStatus(p, proximo) : p
        }),
      })),
      cancelarPedido: (id, quem) => set((s) => ({
        pedidos: s.pedidos.map((p) => {
          const pode = quem === 'cliente' ? p.status === 'recebido' : proximoStatus(p.status) !== null
          return p.id === id && pode ? comStatus(p, 'cancelado') : p
        }),
      })),

      salvarLoja: (loja) => set({ loja }),
      definirAberta: (aberta) => set({ aberta }),
      atualizarProduto: (id, mudanca) => set((s) => ({
        produtos: s.produtos.map((p) => (p.id === id ? { ...p, ...mudanca } : p)),
      })),
      criarCupom(cupom) {
        if (get().cupons.some((c) => c.codigo === cupom.codigo)) return { ok: false, erro: 'Já existe um cupom com esse código.' }
        set((s) => ({ cupons: [cupom, ...s.cupons] }))
        return { ok: true, valor: undefined }
      },
      alternarCupom: (codigo) => set((s) => ({
        cupons: s.cupons.map((c) => (c.codigo === codigo ? { ...c, ativo: !c.ativo } : c)),
      })),
    }),
    {
      name: CHAVE,
      version: 2,
      // v1 não tinha fotos: completa sem perder preços, pedidos e contas já gravados.
      migrate: (gravado, versao) => {
        const antigo = gravado as Estado
        if (versao >= 2) return antigo
        return {
          ...antigo,
          loja: { ...LOJA_INICIAL, ...antigo.loja },
          produtos: antigo.produtos.map((p) => ({ ...p, foto: PRODUTOS.find((x) => x.id === p.id)?.foto })),
        }
      },
    },
  ),
)

// Loja e painel abertos em abas diferentes enxergam as mudanças na hora.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === CHAVE) void useLoja.persist.rehydrate()
  })
}

export const useCliente = () => useLoja((s) => s.clientes.find((c) => c.id === s.clienteId))
