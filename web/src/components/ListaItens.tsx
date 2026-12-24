import { reais } from '@comum/dinheiro.ts'
import type { ItemPedido } from '@comum/tipos.ts'

export function ListaItens({ itens, precos = true }: { itens: ItemPedido[]; precos?: boolean }) {
  return (
    <ul className="grid gap-2">
      {itens.map((i, n) => (
        <li key={n} className="flex justify-between gap-3">
          <span className="min-w-0 break-words">
            <span className="font-semibold">{i.quantidade}× {i.nome}</span>
            {i.sem.length > 0 && <span className="block text-sm font-medium text-tomate">Sem {i.sem.join(', ').toLowerCase()}</span>}
            {i.com.length > 0 && <span className="block text-sm font-medium text-alface">Mais {i.com.join(', ').toLowerCase()}</span>}
            {i.observacao && <span className="block text-sm text-tinta-suave">Obs.: {i.observacao}</span>}
          </span>
          {precos && <span className="tabular-nums">{reais(i.precoUnitario * i.quantidade)}</span>}
        </li>
      ))}
    </ul>
  )
}
