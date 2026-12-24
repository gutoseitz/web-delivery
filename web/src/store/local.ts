import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { CUPONS, GRUPOS, PRODUTOS } from '@comum/cardapio.ts'
import { LOJA_INICIAL } from '@comum/loja.ts'
import { montarPedido } from '@comum/pedido.ts'
import { recusaCupom } from '@comum/precos.ts'
import { proximoStatus } from '@comum/status.ts'
import type { Cliente, Pedido, Resultado, StatusPedido } from '@comum/tipos.ts'
import { gerarSal, hashSenha } from '../lib/senha'
import type { Loja } from './contrato'

type Conta = Cliente & { senhaHash: string; sal: string }
type Estado = Loja & { contas: Conta[] }

const CHAVE = 'web-delivery:loja'
const FEITO: Resultado = { ok: true, valor: undefined }
const publico = ({ id, nome, email, telefone, endereco }: Conta): Cliente => ({ id, nome, email, telefone, endereco })

const comStatus = (p: Pedido, status: StatusPedido): Pedido => ({
  ...p, status, historico: [...p.historico, { status, em: new Date().toISOString() }],
})

/** Demonstração: tudo fica no localStorage deste navegador. */
export const criarLojaLocal = () => {
  const useLocal = create<Estado>()(
    persist(
      (set, get) => {
        const gravar = (parte: Partial<Estado> | ((s: Estado) => Partial<Estado>)): void => { set(parte) }
        const mudarPedido = (id: string, fn: (p: Pedido) => Pedido) =>
          gravar((s) => ({ pedidos: s.pedidos.map((p) => (p.id === id ? fn(p) : p)) }))
        const anteriores = () => get().pedidos.filter((p) => p.clienteId === get().cliente?.id && p.status !== 'cancelado').length

        return {
          situacao: 'pronta',
          aviso: null,
          loja: LOJA_INICIAL,
          aberta: true,
          produtos: PRODUTOS,
          grupos: GRUPOS,
          cupons: CUPONS,
          pedidos: [],
          contas: [],
          cliente: null,
          donoLogado: false,

          carregar: async () => {},
          fecharAviso: () => set({ aviso: null }),

          async cadastrar({ nome, email, telefone, senha }) {
            const e = email.trim().toLowerCase()
            const existe = () => get().contas.some((c) => c.email === e)
            const erro = { ok: false as const, erro: 'Já existe uma conta com esse e-mail. Tente entrar.' }
            if (existe()) return erro
            const sal = gerarSal()
            const senhaHash = await hashSenha(senha, sal)
            if (existe()) return erro
            const conta = { id: crypto.randomUUID(), nome: nome.trim(), email: e, telefone: telefone.trim(), sal, senhaHash }
            set((s) => ({ contas: [...s.contas, conta], cliente: publico(conta) }))
            return FEITO
          },
          async entrar(email, senha) {
            const conta = get().contas.find((c) => c.email === email.trim().toLowerCase())
            if (!conta || (await hashSenha(senha, conta.sal)) !== conta.senhaHash) return { ok: false, erro: 'E-mail ou senha não conferem.' }
            set({ cliente: publico(conta) })
            return FEITO
          },
          sair: async () => gravar({ cliente: null }),
          async entrarDono() { set({ donoLogado: true }); return FEITO },
          sairDono: async () => gravar({ donoLogado: false }),

          async consultarCupom({ codigo, subtotal, entrega }) {
            const cupom = get().cupons.find((c) => c.codigo === codigo)
            const recusa = recusaCupom(cupom, { subtotal, entrega, pedidosAnteriores: anteriores() })
            return recusa || !cupom ? { ok: false, erro: recusa ?? '' } : { ok: true, valor: cupom }
          },
          async fazerPedido(novo) {
            const s = get()
            if (!s.cliente) return { ok: false, erro: 'Entre na sua conta para fechar o pedido.' }
            const montado = montarPedido(novo, { ...s, cupom: s.cupons.find((c) => c.codigo === novo.codigoCupom), pedidosAnteriores: anteriores() })
            if (!montado.ok) return montado
            const cliente = { ...s.cliente, endereco: novo.endereco ?? s.cliente.endereco }
            const pedido: Pedido = {
              ...montado.valor,
              id: crypto.randomUUID(),
              numero: Math.max(100, ...s.pedidos.map((p) => p.numero)) + 1,
              clienteId: cliente.id, clienteNome: cliente.nome, clienteTelefone: cliente.telefone,
              entrega: novo.entrega, endereco: novo.endereco, pagamento: novo.pagamento, trocoPara: novo.trocoPara,
              cupom: novo.codigoCupom,
              status: 'recebido',
              historico: [{ status: 'recebido', em: new Date().toISOString() }],
            }
            set({
              pedidos: [pedido, ...s.pedidos], cliente,
              contas: s.contas.map((c) => (c.id === cliente.id ? { ...c, endereco: cliente.endereco } : c)),
            })
            return { ok: true, valor: pedido }
          },
          cancelarMeuPedido: async (id) => mudarPedido(id, (p) => (p.status === 'recebido' ? comStatus(p, 'cancelado') : p)),

          // `de` evita pular etapa se o botão for clicado duas vezes ou em duas abas.
          avancarPedido: async (id, de) => mudarPedido(id, (p) => {
            const proximo = proximoStatus(p.status)
            return p.status === de && proximo ? comStatus(p, proximo) : p
          }),
          cancelarPedido: async (id) => mudarPedido(id, (p) => (proximoStatus(p.status) ? comStatus(p, 'cancelado') : p)),
          definirAberta: async (aberta) => gravar({ aberta }),
          async salvarLoja(loja) { set({ loja }); return FEITO },
          async criarProduto(dados) {
            set((s) => ({ produtos: [...s.produtos, { ...dados, id: crypto.randomUUID(), disponivel: true }] }))
            return FEITO
          },
          async editarProduto(id, dados) {
            set((s) => ({ produtos: s.produtos.map((p) => (p.id === id ? { ...p, ...dados } : p)) }))
            return FEITO
          },
          mudarProduto: async (id, mudanca) => gravar((s) => ({ produtos: s.produtos.map((p) => (p.id === id ? { ...p, ...mudanca } : p)) })),
          excluirProduto: async (id) => gravar((s) => ({ produtos: s.produtos.filter((p) => p.id !== id) })),
          async salvarGrupo(id, grupo) {
            set((s) => ({
              grupos: id ? s.grupos.map((g) => (g.id === id ? { ...grupo, id } : g)) : [...s.grupos, { ...grupo, id: crypto.randomUUID() }],
            }))
            return FEITO
          },
          excluirGrupo: async (id) => gravar((s) => ({
            grupos: s.grupos.filter((g) => g.id !== id),
            produtos: s.produtos.map((p) => ({ ...p, grupos: p.grupos?.filter((g) => g !== id) })),
          })),
          async criarCupom(cupom) {
            if (get().cupons.some((c) => c.codigo === cupom.codigo)) return { ok: false, erro: 'Já existe um cupom com esse código.' }
            set((s) => ({ cupons: [{ ...cupom, ativo: true }, ...s.cupons] }))
            return FEITO
          },
          alternarCupom: async (codigo, ativo) => gravar((s) => ({ cupons: s.cupons.map((c) => (c.codigo === codigo ? { ...c, ativo } : c)) })),
        }
      },
      {
        name: CHAVE,
        version: 4,
        // Versões antigas: completa as fotos (v1), o formato das contas (v2) e as opções (v3) sem perder o que foi gravado.
        migrate: (gravado, versao) => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const antigo = gravado as any
          const comOpcoes = (e: typeof antigo) => ({
            ...e,
            grupos: GRUPOS,
            produtos: e.produtos.map((p: { id: string }) => ({ ...p, grupos: PRODUTOS.find((x) => x.id === p.id)?.grupos ?? [] })),
          })
          if (versao >= 4) return antigo
          if (versao === 3) return comOpcoes(antigo)
          const { clientes = [], clienteId, ...resto } = antigo
          const conta = clientes.find((c: Conta) => c.id === clienteId)
          return comOpcoes({
            ...resto,
            contas: clientes,
            cliente: conta ? publico(conta) : null,
            loja: { ...LOJA_INICIAL, ...antigo.loja },
            produtos: antigo.produtos.map((p: { id: string; foto?: string }) => ({ ...p, foto: p.foto ?? PRODUTOS.find((x) => x.id === p.id)?.foto })),
          })
        },
      },
    ),
  )

  // Loja e painel abertos em abas diferentes enxergam as mudanças na hora.
  window.addEventListener('storage', (e) => {
    if (e.key === CHAVE) void useLocal.persist.rehydrate()
  })
  return useLocal
}
