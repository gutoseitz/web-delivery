import { reais } from '@comum/dinheiro.ts'
import type { ItemPedido } from '@comum/tipos.ts'

export function ListaItens({ itens, precos = true }: { itens: ItemPedido[]; precos?: boolean }) {
  return (
    <ul className="grid gap-2">
      {itens.map((i, n) => (
        <li key={n} className={`flex justify-between gap-3 ${i.cancelado ? 'line-through opacity-60' : ''}`}>
          <span className="min-w-0 break-words">
            <span className="font-semibold">{i.quantidade}× {i.nome}</span>
            {i.escolhas?.map((e) => (
              <span key={e.grupo} className="block text-sm"><span className="text-tinta-suave">{e.grupo}:</span> <span className="font-medium">{e.opcoes.join(', ')}</span></span>
            ))}
            {i.sem.length > 0 && <span className="block text-sm font-medium text-tomate">Sem {i.sem.join(', ').toLowerCase()}</span>}
            {i.com.length > 0 && <span className="block text-sm font-medium text-alface">Mais {i.com.join(', ').toLowerCase()}</span>}
            {i.observacao && <span className="block text-sm text-tinta-suave">Obs.: {i.observacao}</span>}
          </span>
          {precos && <span className="tabular-nums">{i.cancelado ? 'Cancelado' : reais(i.precoUnitario * i.quantidade)}</span>}
        </li>
      ))}
    </ul>
  )
}
