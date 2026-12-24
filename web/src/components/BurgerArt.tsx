import type { ReactNode } from 'react'
import type { TipoCamada } from '@comum/tipos.ts'

/** Altura que cada camada ocupa na pilha e o desenho dela, com y=0 no topo da camada. */
const CAMADAS: Record<TipoCamada, { altura: number; desenho: ReactNode }> = {
  topo: {
    altura: 52,
    desenho: (
      <>
        <path d="M22 52C16 14 52 0 100 0s84 14 78 52z" fill="#dc8a2f" />
        <path d="M40 24C52 10 74 6 98 6" stroke="#f0b566" strokeWidth="6" strokeLinecap="round" fill="none" />
        {[[70, 20], [96, 14], [122, 19], [146, 29], [108, 30], [84, 34], [58, 36], [132, 38]].map(([x, y], i) => (
          <ellipse key={i} cx={x} cy={y} rx="4.5" ry="2.6" fill="#ffe9bf" transform={`rotate(${i * 37 - 20} ${x} ${y})`} />
        ))}
      </>
    ),
  },
  base: { altura: 24, desenho: <path d="M22 0h156v7q0 17-20 17H42Q22 24 22 7z" fill="#dc8a2f" /> },
  carne: {
    altura: 23,
    desenho: (
      <>
        <rect x="17" width="166" height="23" rx="11" fill="#54241b" />
        <path d="M34 8h16M66 15h20M104 8h14M134 15h22" stroke="#7a3a2a" strokeWidth="4" strokeLinecap="round" />
      </>
    ),
  },
  smash: {
    altura: 12,
    desenho: (
      <>
        <path d="M12 6q2-6 14-5h148q13-1 14 5 0 6-9 5l-12 1-14-1-20 1-22-1-20 1-24-1-20 1-15-1q-20 2-20-5z" fill="#54241b" />
        <path d="M36 6h14M78 7h18M128 6h16" stroke="#7a3a2a" strokeWidth="3" strokeLinecap="round" />
      </>
    ),
  },
  frango: {
    altura: 23,
    desenho: (
      <>
        <path d="M14 12Q12 0 28 2q10-4 22 0 14-4 26 0 14-4 26 0 12-4 26 0 14-4 24 0 14-4 24 2 14 0 10 10 2 11-14 9-14 4-26 0-14 4-28 0-14 4-28 0-14 4-26 0-12 4-24 0-14 0-12-11z" fill="#d28a24" />
        <path d="M34 9l6 3M62 14l7-3M92 8l6 4M120 14l7-4M150 9l6 3" stroke="#f2bd5a" strokeWidth="3.5" strokeLinecap="round" />
      </>
    ),
  },
  graos: {
    altura: 23,
    desenho: (
      <>
        <rect x="17" width="166" height="23" rx="11" fill="#5b2140" />
        {[[36, 8], [58, 15], [80, 7], [104, 15], [126, 8], [150, 14]].map(([x, y]) => (
          <ellipse key={x} cx={x} cy={y} rx="5" ry="3" fill="#8c3f68" />
        ))}
      </>
    ),
  },
  cheddar: { altura: 6, desenho: <path d="M16 0h168q3 6-4 6h-22l-13 13-14-13H86L70 22 54 6H20q-7 0-4-6z" fill="#ff9d1c" /> },
  queijo: { altura: 6, desenho: <path d="M16 0h168q3 6-4 6h-40l-14 14-14-14H58L46 16 34 6H20q-7 0-4-6z" fill="#ffd95e" /> },
  alface: {
    altura: 9,
    desenho: <path d="M12 3q4-4 12-3h152q9-1 12 3 1 9-8 8-7-1-11 3-6 4-13-1-7-5-14 0-7 5-14 0t-14 0-14 0-14 0-14 0-14 0-14 0-13 1q-4-4-11-3-9 1-8-8z" fill="#55a03c" />,
  },
  tomate: {
    altura: 10,
    desenho: (
      <>
        <rect x="24" width="72" height="10" rx="5" fill="#dd3a28" />
        <rect x="104" width="72" height="10" rx="5" fill="#dd3a28" />
        <path d="M36 5h48M116 5h48" stroke="#f47a66" strokeWidth="2.5" strokeLinecap="round" />
      </>
    ),
  },
  cebola: {
    altura: 7,
    desenho: (
      <>
        {[22, 62, 102, 142].map((x) => (
          <rect key={x} x={x + 1.5} y="1.5" width="33" height="4.5" rx="2.2" fill="#f7e6f2" stroke="#9a3b80" strokeWidth="2.5" />
        ))}
      </>
    ),
  },
  bacon: {
    altura: 9,
    desenho: (
      <>
        <path d="M12 5q11-8 22 0t22 0 22 0 22 0 22 0 22 0 22 0 22 0" stroke="#a52a22" strokeWidth="8" strokeLinecap="round" fill="none" />
        <path d="M14 5q10-7 20 0t22 0 22 0 22 0 22 0 22 0 22 0 20 0" stroke="#f3a999" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  picles: {
    altura: 7,
    desenho: (
      <>
        {[30, 68, 106, 144].map((x) => (
          <rect key={x} x={x} width="30" height="7" rx="3.5" fill="#8aa52c" stroke="#5f7a1c" strokeWidth="1.5" />
        ))}
      </>
    ),
  },
  ovo: {
    altura: 14,
    desenho: (
      <>
        <path d="M76 8q0-14 26-14t26 14z" fill="#ffb31f" />
        <path d="M18 9q8-7 30-4 24-4 54 0 34-5 52 0 24-3 28 4 2 8-14 6l-8 7-10-7q-30 3-52 0-30 3-54-1-30 3-26-5z" fill="#fffaf0" stroke="#eadfcb" />
      </>
    ),
  },
  molho: { altura: 5, desenho: <path d="M22 0h156q4 5-3 6h-18q-2 10-7 10t-7-10H92q-2 7-6 7t-6-7H48q-2 9-7 9t-6-9h-9q-8 0-4-6z" fill="#f4b48a" /> },
}

interface Props {
  /** De baixo para cima. */
  camadas: { id: string; camada: TipoCamada }[]
  /** Espaço extra entre as camadas. */
  folga?: number
  className?: string
  /** Altura mínima do quadro, para o desenho não mudar de escala ao montar. */
  alturaMinima?: number
}

export function BurgerArt({ camadas, folga = 0, className, alturaMinima = 0 }: Props) {
  const alturaAte = (n: number) =>
    camadas.slice(0, n + 1).reduce((soma, c) => soma + CAMADAS[c.camada].altura, n * folga)
  const posicoes = camadas.map((c, i) => ({ ...c, y: -alturaAte(i) }))
  const altura = Math.max(alturaMinima, alturaAte(camadas.length - 1))
  return (
    <svg viewBox={`0 ${-altura - 8} 200 ${altura + 12}`} className={className} aria-hidden="true">
      {posicoes.map(({ id, camada, y }) => (
        <g key={id} className="camada" style={{ transform: `translateY(${y}px)` }}>
          <g>{CAMADAS[camada].desenho}</g>
        </g>
      ))}
    </svg>
  )
}
