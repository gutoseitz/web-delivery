import { X } from 'lucide-react'
import { useLoja } from '../store/loja'

export function AvisoGeral() {
  const { aviso, fecharAviso } = useLoja()
  if (!aviso) return null
  return (
    <div role="alert" className="fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-tinta py-2 pr-2 pl-5 text-white shadow-lg">
      <p className="flex-1 font-medium">{aviso}</p>
      <button onClick={fecharAviso} aria-label="Fechar aviso" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10"><X size={20} /></button>
    </div>
  )
}
