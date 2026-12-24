import { useEffect, useRef, type ReactNode } from 'react'

interface Props {
  rotulo: string
  aoFechar: () => void
  className: string
  children: ReactNode
}

/** Usa o <dialog> nativo: foco preso, Esc e fundo inerte já vêm do navegador. */
export function Modal({ rotulo, aoFechar, className, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    document.documentElement.style.overflow = 'hidden'
    return () => {
      d.close()
      document.documentElement.style.overflow = ''
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={rotulo}
      onCancel={(e) => { e.preventDefault(); aoFechar() }}
      onMouseDown={(e) => { if (e.target === e.currentTarget) aoFechar() }}
      className={`backdrop:bg-tinta/60 ${className}`}
    >
      {children}
    </dialog>
  )
}
