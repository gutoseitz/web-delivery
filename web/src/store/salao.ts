import { create } from 'zustand'
import type { Caixa, Destino, Funcionario, HistoricoContas, ItemCarrinho, Papel, Resultado, Salao, Vendas } from '@comum/tipos.ts'
import { pedir, simplificar } from '../lib/api'
import { useLoja } from './loja'

/** Consumo no local. Existe só com a API: a demonstração não tem equipe nem caixa. */
interface EstadoSalao {
  salao: Salao | null
  caixa: { aberto: Caixa | null; anteriores: Caixa[] } | null
  lerSalao(): Promise<void>
  lerCaixa(): Promise<void>
}

/** Sessão vencida ou pessoa desativada: recarrega a sessão, e o painel volta para o login. */
function conferirSessao(r: { ok: boolean; status?: number }) {
  if (!r.ok && r.status === 401) void useLoja.getState().carregar()
}

export const useSalao = create<EstadoSalao>()((set) => ({
  salao: null,
  caixa: null,
  async lerSalao() {
    const r = await pedir<Salao>('GET', '/painel/salao')
    if (r.ok) set({ salao: r.valor })
    conferirSessao(r)
  },
  async lerCaixa() {
    const r = await pedir<NonNullable<EstadoSalao['caixa']>>('GET', '/painel/caixa')
    if (r.ok) set({ caixa: r.valor })
    conferirSessao(r)
  },
}))

window.addEventListener('salao', () => {
  // Atualiza só o que alguma tela já abriu.
  const s = useSalao.getState()
  if (s.salao) void s.lerSalao()
  if (s.caixa) void s.lerCaixa()
})

async function agir(metodo: string, caminho: string, corpo?: unknown): Promise<Resultado> {
  const r = await pedir(metodo, `/painel${caminho}`, corpo)
  conferirSessao(r)
  const s = useSalao.getState()
  await Promise.all([s.lerSalao(), s.caixa && s.lerCaixa()])
  return simplificar(r)
}

export async function lancar(destino: Destino, itens: ItemCarrinho[], totalEsperado: number): Promise<Resultado<{ comandaId: string }>> {
  const r = await pedir<{ comandaId: string }>('POST', '/painel/salao/lancar', { destino, itens, totalEsperado })
  conferirSessao(r)
  await useSalao.getState().lerSalao()
  if (!r.ok) void useLoja.getState().carregarCardapio()
  return r
}

export const moverComanda = (id: string, mesaId: string) => agir('POST', `/salao/comandas/${id}/mover`, { mesaId })
export const ajustarComanda = (id: string, ajuste: { desconto?: number; descontoPercentual?: number; taxaPercentual?: number }) => agir('PATCH', `/salao/comandas/${id}`, ajuste)
export const pagarComanda = (id: string, forma: string, valor: number) => agir('POST', `/salao/comandas/${id}/pagamentos`, { forma, valor })
export const cancelarItem = (pedidoId: string, indice: number) => agir('POST', `/salao/pedidos/${pedidoId}/itens/${indice}/cancelar`)
export const criarMesa = (nome: string) => agir('POST', '/salao/mesas', { nome })
export const excluirMesa = (id: string) => agir('DELETE', `/salao/mesas/${id}`)
export const abrirCaixa = (fundo: number) => agir('POST', '/caixa/abrir', { fundo })
export const movimentarCaixa = (tipo: string, valor: number, descricao: string) => agir('POST', '/caixa/movimentos', { tipo, valor, descricao })
export const fecharCaixa = (contado: number) => agir('POST', '/caixa/fechar', { contado })

export const lerVendas = (de: string, ate: string) => pedir<Vendas>('GET', `/painel/vendas?${new URLSearchParams({ de, ate })}`)
export const lerHistorico = (de: string, ate: string) => pedir<HistoricoContas>('GET', `/painel/salao/historico?${new URLSearchParams({ de, ate })}`)
export const lerEquipe = () => pedir<Funcionario[]>('GET', '/painel/equipe')
export const criarFuncionario = (f: { nome: string; email: string; senha: string; papel: Exclude<Papel, 'dono'> }) => pedir('POST', '/painel/equipe', f)
export const mudarFuncionario = (id: string, mudanca: { ativo?: boolean; senha?: string }) => pedir('PATCH', `/painel/equipe/${id}`, mudanca)
