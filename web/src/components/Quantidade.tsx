import { Minus, Plus, Trash2 } from 'lucide-react'

interface Props { valor: number; aoMudar: (n: number) => void; minimo?: number; nome: string }

export function Quantidade({ valor, aoMudar, minimo = 1, nome }: Props) {
  const botao = 'grid size-11 place-items-center rounded-full hover:bg-fundo disabled:opacity-35'
  return (
    <div className="inline-flex items-center rounded-full border-2 border-linha bg-white">
      <button type="button" className={botao} disabled={valor <= minimo} onClick={() => aoMudar(valor - 1)}
        aria-label={minimo === 0 && valor === 1 ? `Remover ${nome}` : `Diminuir ${nome}`}>
        {minimo === 0 && valor === 1 ? <Trash2 size={17} /> : <Minus size={17} />}
      </button>
      <span className="min-w-6 text-center font-bold tabular-nums" aria-live="polite">{valor}</span>
      <button type="button" className={botao} disabled={valor >= 20} onClick={() => aoMudar(valor + 1)} aria-label={`Aumentar ${nome}`}>
        <Plus size={17} />
      </button>
    </div>
  )
}
