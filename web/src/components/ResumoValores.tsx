import { reais } from '@comum/dinheiro.ts'
import type { Totais } from '@comum/tipos.ts'

export function ResumoValores({ subtotal, frete, desconto, total, cupom }: Totais & { cupom?: string }) {
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-y-1.5 tabular-nums">
      <dt>Itens</dt><dd className="text-right">{reais(subtotal)}</dd>
      <dt>Entrega</dt><dd className="text-right">{frete ? reais(frete) : 'Grátis'}</dd>
      {desconto > 0 && (
        <><dt className="font-medium text-alface">Cupom {cupom}</dt><dd className="text-right font-medium text-alface">−{reais(desconto)}</dd></>
      )}
      <dt className="mt-1.5 border-t-2 border-linha pt-2.5 text-lg font-bold">Total</dt>
      <dd className="mt-1.5 border-t-2 border-linha pt-2.5 text-right text-lg font-bold">{reais(total)}</dd>
    </dl>
  )
}
