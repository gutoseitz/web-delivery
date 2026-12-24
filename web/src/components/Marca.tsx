import { useEffect } from 'react'
import { useLoja } from '../store/loja'

export function Marca({ className = '' }: { className?: string }) {
  const nome = useLoja((s) => s.loja.nome)
  useEffect(() => { document.title = nome }, [nome])
  return (
    <span className={`flex min-w-0 items-center gap-2 font-display text-base leading-tight min-[375px]:text-xl sm:gap-2.5 sm:text-2xl ${className}`}>
      <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-9 shrink-0" />
      <span className="line-clamp-2 min-w-0 break-words">{nome}</span>
    </span>
  )
}
