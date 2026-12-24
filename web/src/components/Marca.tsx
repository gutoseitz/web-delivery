import { useEffect } from 'react'
import { useLoja } from '../store/loja'

export function Marca({ className = '' }: { className?: string }) {
  const nome = useLoja((s) => s.loja.nome)
  useEffect(() => { document.title = nome }, [nome])
  return (
    <span className={`inline-flex min-w-0 items-center gap-2.5 font-display text-xl sm:text-2xl ${className}`}>
      <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-9 shrink-0" />
      <span className="truncate">{nome}</span>
    </span>
  )
}
