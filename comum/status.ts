import type { FormaEntrega, StatusPedido } from './tipos.ts'

export const ETAPAS: StatusPedido[] = ['recebido', 'producao', 'saiu', 'concluido']

export function nomeStatus(status: StatusPedido, entrega: FormaEntrega): string {
  switch (status) {
    case 'recebido': return 'Recebido'
    case 'producao': return 'Em produção'
    case 'saiu': return entrega === 'entrega' ? 'Saiu para entrega' : 'Pronto para retirada'
    case 'concluido': return entrega === 'entrega' ? 'Entregue' : 'Retirado'
    case 'cancelado': return 'Cancelado'
  }
}

export function proximoStatus(status: StatusPedido): StatusPedido | null {
  const i = ETAPAS.indexOf(status)
  return i === -1 ? null : (ETAPAS[i + 1] ?? null)
}

export function acaoStatus(status: StatusPedido, entrega: FormaEntrega): string | null {
  switch (status) {
    case 'recebido': return 'Colocar em produção'
    case 'producao': return entrega === 'entrega' ? 'Saiu para entrega' : 'Pronto para retirada'
    case 'saiu': return entrega === 'entrega' ? 'Marcar entregue' : 'Marcar retirado'
    default: return null
  }
}

export const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

export const dataHora = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
