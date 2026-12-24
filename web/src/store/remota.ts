import { create } from 'zustand'
import { LOJA_INICIAL } from '@comum/loja.ts'
import type { Cliente, ConfigLoja, Cupom, GrupoOpcoes, Pedido, Produto, Resultado } from '@comum/tipos.ts'
import type { Loja } from './contrato'

type Resposta<T> = { ok: true; valor: T } | { ok: false; erro: string; status: number }

async function pedir<T = undefined>(metodo: string, caminho: string, corpo?: unknown): Promise<Resposta<T>> {
  try {
    const res = await fetch(`/api${caminho}`, {
      method: metodo,
      headers: corpo === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
    const dados = await res.json()
    return res.ok ? { ok: true, valor: dados } : { ok: false, erro: dados.erro, status: res.status }
  } catch {
    return { ok: false, erro: 'Não consegui falar com o servidor. Confira a internet e tente de novo.', status: 0 }
  }
}

/** Dados no servidor. Cada mudança é confirmada pela API, e as telas abertas são avisadas por /api/eventos. */
export const criarLojaRemota = () => {
  let eventos: EventSource | null = null
  let atualizarCardapio: () => Promise<unknown> = async () => {}

  const useRemota = create<Loja>()((set, get) => {
    const juntar = (novos: Pedido[]) => set((s) => {
      const porId = new Map([...s.pedidos, ...novos].map((p) => [p.id, p]))
      return { pedidos: [...porId.values()].sort((a, b) => b.numero - a.numero) }
    })

    async function lerLoja() {
      const r = await pedir<{ loja: ConfigLoja; aberta: boolean; produtos: Produto[]; grupos: GrupoOpcoes[] }>('GET', '/loja')
      if (r.ok) set(r.valor)
      return r.ok
    }
    atualizarCardapio = lerLoja
    async function lerPainel() {
      const r = await pedir<{ cupons: Cupom[]; pedidos: Pedido[] }>('GET', '/painel')
      if (r.ok) { set({ cupons: r.valor.cupons }); juntar(r.valor.pedidos) }
      else if (r.status === 401) esquecerDono()
    }
    async function lerMeusPedidos() {
      const r = await pedir<Pedido[]>('GET', '/pedidos')
      if (r.ok) juntar(r.valor)
      else if (r.status === 401) esquecerCliente()
    }
    async function lerPedidos() {
      await Promise.all([get().cliente && lerMeusPedidos(), get().donoLogado && lerPainel()])
    }

    /** Reabre a conexão quando muda quem está logado; sem ninguém, não há o que ouvir. */
    function escutar() {
      eventos?.close()
      eventos = null
      if (!get().cliente && !get().donoLogado) return
      eventos = new EventSource('/api/eventos')
      let caiu = false
      eventos.onerror = () => { caiu = true }
      // Ao reconectar, busca o que pode ter mudado enquanto estava fora do ar.
      eventos.onopen = () => { if (caiu) { caiu = false; void lerLoja(); void lerPedidos() } }
      eventos.addEventListener('pedidos', () => void lerPedidos())
      eventos.addEventListener('loja', () => void lerLoja())
    }

    function esquecerCliente() {
      set((s) => ({ cliente: null, pedidos: s.donoLogado ? s.pedidos : [] }))
      escutar()
    }
    function esquecerDono() {
      set((s) => ({ donoLogado: false, cupons: [], pedidos: s.pedidos.filter((p) => p.clienteId === s.cliente?.id) }))
      escutar()
    }

    async function assumirCliente(cliente: Cliente) {
      set({ cliente })
      escutar()
      await lerMeusPedidos()
    }

    const simplificar = (r: Resposta<unknown>): Resultado => (r.ok ? { ok: true, valor: undefined } : { ok: false, erro: r.erro })

    /** Ação do painel: se a sessão venceu, volta para o login; senão atualiza o que mudou. */
    async function noPainel(metodo: string, caminho: string, corpo: unknown, reler: () => Promise<unknown>): Promise<Resultado> {
      const r = await pedir(metodo, `/painel${caminho}`, corpo)
      if (!r.ok && r.status === 401) esquecerDono()
      else await reler()
      return simplificar(r)
    }
    const avisando = async (acao: Promise<Resultado>) => {
      const r = await acao
      set({ aviso: r.ok ? null : r.erro })
    }

    return {
      situacao: 'carregando',
      aviso: null,
      loja: LOJA_INICIAL,
      aberta: true,
      produtos: [],
      grupos: [],
      cupons: [],
      pedidos: [],
      cliente: null,
      donoLogado: false,

      async carregar() {
        set({ situacao: 'carregando' })
        const [loja, sessao] = await Promise.all([lerLoja(), pedir<{ cliente: Cliente | null; dono: boolean }>('GET', '/sessao')])
        if (!loja || !sessao.ok) return set({ situacao: 'erro' })
        set({ cliente: sessao.valor.cliente, donoLogado: sessao.valor.dono })
        await lerPedidos()
        escutar()
        set({ situacao: 'pronta' })
      },
      fecharAviso: () => set({ aviso: null }),

      async cadastrar(d) {
        const r = await pedir<Cliente>('POST', '/cadastro', d)
        if (r.ok) await assumirCliente(r.valor)
        return simplificar(r)
      },
      async entrar(email, senha) {
        const r = await pedir<Cliente>('POST', '/entrar', { email, senha })
        if (r.ok) await assumirCliente(r.valor)
        return simplificar(r)
      },
      async sair() {
        const r = await pedir('POST', '/sair')
        if (r.ok) esquecerCliente()
        else set({ aviso: r.erro })
      },
      async entrarDono(email, senha) {
        const r = await pedir('POST', '/painel/entrar', { email, senha })
        if (r.ok) {
          await lerPainel()
          set({ donoLogado: true })
          escutar()
        }
        return simplificar(r)
      },
      async sairDono() {
        const r = await pedir('POST', '/painel/sair')
        if (r.ok) esquecerDono()
        else set({ aviso: r.erro })
      },

      consultarCupom: (consulta) => pedir<Cupom>('POST', '/cupons/consultar', consulta),
      async fazerPedido(novo) {
        const r = await pedir<Pedido>('POST', '/pedidos', novo)
        if (r.ok) {
          juntar([r.valor])
          set((s) => ({ cliente: s.cliente && { ...s.cliente, endereco: r.valor.endereco ?? s.cliente.endereco } }))
        } else if (r.status === 401) esquecerCliente()
        else await lerLoja() // preço ou cardápio podem ter mudado
        return r
      },
      async cancelarMeuPedido(id) {
        await avisando(pedir('POST', `/pedidos/${id}/cancelar`).then(simplificar))
        await lerMeusPedidos()
      },

      avancarPedido: (id, de) => avisando(noPainel('POST', `/pedidos/${id}/avancar`, { de }, lerPainel)),
      cancelarPedido: (id) => avisando(noPainel('POST', `/pedidos/${id}/cancelar`, undefined, lerPainel)),
      definirAberta: (aberta) => avisando(noPainel('PUT', '/aberta', { aberta }, lerLoja)),
      salvarLoja: (loja) => noPainel('PUT', '/loja', loja, lerLoja),
      criarProduto: (dados) => noPainel('POST', '/produtos', dados, lerLoja),
      editarProduto: (id, dados) => noPainel('PUT', `/produtos/${id}`, dados, lerLoja),
      mudarProduto: (id, mudanca) => avisando(noPainel('PATCH', `/produtos/${id}`, mudanca, lerLoja)),
      excluirProduto: (id) => avisando(noPainel('DELETE', `/produtos/${id}`, undefined, lerLoja)),
      salvarGrupo: (id, grupo) => noPainel(id ? 'PUT' : 'POST', id ? `/grupos/${id}` : '/grupos', grupo, lerLoja),
      excluirGrupo: (id) => avisando(noPainel('DELETE', `/grupos/${id}`, undefined, lerLoja)),
      criarCupom: (cupom) => noPainel('POST', '/cupons', cupom, lerPainel),
      alternarCupom: (codigo, ativo) => avisando(noPainel('PATCH', `/cupons/${codigo}`, { ativo }, lerPainel)),
    }
  })

  // Quem só está olhando não mantém conexão aberta; ao voltar para a aba, atualiza o cardápio.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !eventos) void atualizarCardapio()
  })
  return useRemota
}
