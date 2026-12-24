import { useId, type InputHTMLAttributes } from 'react'

interface Props extends InputHTMLAttributes<HTMLInputElement> { rotulo: string; dica?: string; erro?: string }

export function Campo({ rotulo, dica, erro, className = '', ...input }: Props) {
  const id = useId()
  const ajuda = erro ?? dica
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">{rotulo}</label>
      <input id={id} className="campo" aria-invalid={erro ? true : undefined} aria-describedby={ajuda ? `${id}-a` : undefined} {...input} />
      {ajuda && <p id={`${id}-a`} className={`mt-1 text-sm ${erro ? 'font-medium text-tomate' : 'text-tinta-suave'}`}>{ajuda}</p>}
    </div>
  )
}

export function Aviso({ children }: { children: string }) {
  return <p role="alert" className="rounded-xl bg-tomate-claro px-4 py-3 font-medium text-tomate-escuro">{children}</p>
}
