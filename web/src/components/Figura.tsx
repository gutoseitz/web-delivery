import type { ReactNode } from 'react'
import type { FiguraSimples, Produto } from '@comum/tipos.ts'
import { BurgerArt } from './BurgerArt'

const FIGURAS: Record<FiguraSimples, ReactNode> = {
  batata: (
    <>
      {[[42, 22, -10], [54, 12, -4], [66, 20, 3], [78, 8, -3], [90, 18, 5], [102, 12, 9], [60, 30, 0], [84, 28, 2]].map(([x, y, r], i) => (
        <rect key={i} x={x} y={y} width="11" height="75" rx="3" fill={i % 2 ? '#ffc94a' : '#f5b02a'} transform={`rotate(${r} ${x + 5} 90)`} />
      ))}
      <path d="M34 66q46 20 92 0l-10 76H44z" fill="#cf2a1b" />
      <path d="M66 100q14-20 28 0-3 18-14 18t-14-18z" fill="#fff" />
    </>
  ),
  aneis: (
    <>
      {[[54, 112], [106, 112], [80, 82], [60, 54], [102, 50]].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <ellipse cx={x} cy={y} rx="27" ry="20" fill="none" stroke="#b9711a" strokeWidth="15" />
          <ellipse cx={x} cy={y - 2} rx="27" ry="20" fill="none" stroke="#e0a13a" strokeWidth="11" />
        </g>
      ))}
    </>
  ),
  lata: (
    <>
      <path d="M50 24h60l8 12v94l-8 12H50l-8-12V36z" fill="#cf2a1b" />
      <path d="M50 24h60l8 12H42zM42 130h76l-8 12H50z" fill="#cfc6cc" />
      <path d="M42 92q38-34 76-12v24q-38-22-76 12z" fill="#fff" />
      <rect x="72" y="17" width="18" height="6" rx="3" fill="#9d9299" />
    </>
  ),
  copo: (
    <>
      <path d="M94 4l-10 60" stroke="#cf2a1b" strokeWidth="7" strokeLinecap="round" />
      <path d="M40 34h80l-10 108H50z" fill="#eef7e4" stroke="#c9dcb8" strokeWidth="3" />
      <path d="M44 56h72l-8 82H52z" fill="#d6e885" />
      <rect x="58" y="66" width="20" height="20" rx="4" fill="#fff" opacity=".7" transform="rotate(12 68 76)" />
      <rect x="82" y="86" width="20" height="20" rx="4" fill="#fff" opacity=".7" transform="rotate(-14 92 96)" />
      <circle cx="116" cy="36" r="20" fill="#5d9a34" /><circle cx="116" cy="36" r="15" fill="#e6f2a8" />
      <path d="M116 22v28M102 36h28M106 26l20 20M126 26l-20 20" stroke="#5d9a34" strokeWidth="2" />
    </>
  ),
  milkshake: (
    <>
      <path d="M100 2L88 50" stroke="#2b1022" strokeWidth="7" strokeLinecap="round" />
      <path d="M46 54h68l-12 82H58z" fill="#f49bb0" />
      <path d="M54 54q4 40 10 0 6 56 14 0 6 36 14 0 6 48 12 0z" fill="#cf2a4a" />
      <path d="M38 54q-2-16 14-17 4-17 28-17t28 17q16 1 14 17z" fill="#fffaf4" stroke="#eadfe4" strokeWidth="2" />
      <circle cx="70" cy="18" r="10" fill="#cf2a1b" />
      <rect x="54" y="136" width="52" height="8" rx="4" fill="#d9ccd4" />
    </>
  ),
  brownie: (
    <>
      <path d="M22 74l56-28 62 22-54 32z" fill="#6b3524" />
      <path d="M22 74l64 26v40l-64-28z" fill="#43190f" /><path d="M140 68l-54 32v40l54-34z" fill="#522215" />
      {[[62, 66], [84, 60], [92, 80], [112, 70], [66, 82]].map(([x, y]) => (
        <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="7" ry="4" fill="#d9a566" transform={`rotate(${x} ${x} ${y})`} />
      ))}
    </>
  ),
}

const PRATO = (
  <>
    <circle cx="80" cy="76" r="60" fill="#fff" stroke="#e7dfe5" strokeWidth="4" />
    <circle cx="80" cy="76" r="38" fill="#f8f5f7" stroke="#e7dfe5" strokeWidth="4" />
  </>
)

export function Figura({ produto, className }: { produto: Produto; className?: string }) {
  if (produto.figura === 'burger') return <BurgerArt camadas={produto.ingredientes ?? []} className={className} />
  return <svg viewBox="0 0 160 150" className={className} aria-hidden="true">{produto.figura ? FIGURAS[produto.figura] : PRATO}</svg>
}
