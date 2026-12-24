import { Printer } from 'lucide-react'
import { useState } from 'react'
import { reais } from '@comum/dinheiro.ts'
import { NOME_FORMA } from '@comum/salao.ts'
import { hora, nomeStatus } from '@comum/status.ts'
import type { Comanda } from '@comum/tipos.ts'
import { cancelarItem } from '../store/salao'
import { imprimir } from '../store/impressao'
import { Aviso } from './Campo'

/** Itens, valores e pagamentos de uma conta, aberta ou já encerrada. */
export function Consumo({ conta, podeCancelar = false, encerrada = false }: { conta: Comanda; podeCancelar?: boolean; encerrada?: boolean }) {
  const [erro, setErro] = useState<string | null>(null)
  return (
    <>
      <ul className="grid gap-4">
        {conta.pedidos.map((p) => (
          <li key={p.id}>
            <p className="mb-1 flex justify-between text-sm text-tinta-suave"><span>Pedido {p.numero}, {hora(p.historico[0].em)}</span><span className={p.status === 'saiu' ? 'font-semibold text-alface' : ''}>{nomeStatus(p.status, p.entrega)}</span></p>
            {!encerrada && p.status !== 'cancelado' && <button className="-mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold underline underline-offset-4" onClick={() => imprimir({ tipo: 'cozinha', pedido: p })}><Printer size={16} />Imprimir comanda</button>}
            <ul className="grid gap-1.5">
              {p.itens.map((i, n) => {
                const fora = i.cancelado || p.status === 'cancelado'
                const detalhes = [...(i.escolhas ?? []).map((e) => e.opcoes.join(', ')), ...i.sem.map((s) => `sem ${s.toLowerCase()}`), ...i.com.map((c) => `mais ${c.toLowerCase()}`), i.observacao].filter(Boolean).join(', ')
                return (
                  <li key={n} className={`flex gap-3 ${fora ? 'line-through opacity-60' : ''}`}>
                    <span className="min-w-0 flex-1 break-words"><b>{i.quantidade}× {i.nome}</b>{detalhes && <span className="block text-sm text-tinta-suave">{detalhes}</span>}</span>
                    <span className="tabular-nums">{reais(i.precoUnitario * i.quantidade)}</span>
                    {podeCancelar && !fora && (
                      <button aria-label={`Cancelar ${i.nome}`} className="-my-2.5 min-h-11 self-start px-1 text-sm font-semibold text-tomate underline underline-offset-4"
                        onClick={async () => { if (confirm(`Tirar ${i.quantidade}× ${i.nome} da conta?`)) { const r = await cancelarItem(p.id, n); setErro(r.ok ? null : r.erro) } }}>Tirar</button>
                    )}
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ul>
      {erro && <div className="mt-3"><Aviso>{erro}</Aviso></div>}
      <dl className="mt-4 grid grid-cols-[1fr_auto] gap-y-1 border-t-2 border-linha pt-3 tabular-nums">
        <dt>Consumo</dt><dd className="text-right">{reais(conta.subtotal)}</dd>
        {conta.desconto > 0 && <><dt>Desconto{conta.descontoPercentual > 0 && ` (${conta.descontoPercentual}%)`}</dt><dd className="text-right">−{reais(conta.desconto)}</dd></>}
        {conta.taxa > 0 && <><dt>Taxa de serviço ({conta.taxaPercentual}%)</dt><dd className="text-right">{reais(conta.taxa)}</dd></>}
        <dt className="font-bold">Total</dt><dd className="text-right font-bold">{reais(conta.total)}</dd>
        {conta.pagamentos.map((m) => <div key={m.id} className="contents text-alface"><dt>Pago em {NOME_FORMA[m.forma]}, {hora(m.em)}{encerrada && `, por ${m.por}`}</dt><dd className="text-right">−{reais(m.valor)}</dd></div>)}
        {!encerrada && <><dt className="mt-1 text-xl font-bold">Falta pagar</dt><dd className="mt-1 text-right text-xl font-bold">{reais(conta.restante)}</dd></>}
      </dl>
      <button className="botao botao-contorno mt-4 w-full" onClick={() => imprimir({ tipo: 'conta', conta })}><Printer size={18} />Imprimir conta</button>
    </>
  )
}
