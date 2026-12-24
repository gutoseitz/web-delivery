import { ClipboardList, LogOut, Store, TicketPercent, UtensilsCrossed } from 'lucide-react'
import { Link, Navigate, NavLink, Outlet } from 'react-router'
import { useLoja } from '../store/loja'
import { AvisoGeral } from './AvisoGeral'
import { Marca } from './Marca'

const LINKS = [
  { para: '/painel', nome: 'Pedidos', Icone: ClipboardList },
  { para: '/painel/cardapio', nome: 'Cardápio', Icone: UtensilsCrossed },
  { para: '/painel/cupons', nome: 'Cupons', Icone: TicketPercent },
  { para: '/painel/loja', nome: 'Loja', Icone: Store },
]

export function PainelLayout() {
  const { donoLogado, sairDono, aberta, definirAberta } = useLoja()

  if (!donoLogado) return <Navigate to="/entrar?como=dono" replace />

  return (
    <div className="min-h-dvh bg-fundo">
      <header className="bg-tinta text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 px-4 sm:px-6 md:gap-x-6">
          <Link to="/" aria-label="Ver loja" className="min-w-0 flex-1 py-3 md:flex-none"><Marca /></Link>
          <nav aria-label="Painel" className="order-last flex w-full gap-1 md:order-none md:w-auto">
            {LINKS.map(({ para, nome, Icone }) => (
              <NavLink key={para} to={para} end className={({ isActive }) =>
                `flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 border-b-4 px-1 text-sm font-semibold md:h-16 md:flex-row md:gap-2 md:px-3 md:text-base ${isActive ? 'border-white' : 'border-transparent text-white/75 hover:text-white'}`}>
                <Icone size={18} className="shrink-0" />{nome}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <button role="switch" aria-checked={aberta} onClick={() => void definirAberta(!aberta)} className="flex min-h-11 items-center gap-2 rounded-full px-2 font-semibold">
              <span className={`flex h-6 w-11 rounded-full p-0.5 transition-colors ${aberta ? 'bg-[#5cb85c]' : 'bg-white/30'}`}>
                <span className={`size-5 rounded-full bg-white transition-transform ${aberta ? 'translate-x-5' : ''}`} />
              </span>
              <span><span className="sr-only sm:not-sr-only">Loja </span>{aberta ? 'aberta' : 'fechada'}</span>
            </button>
            <button onClick={() => void sairDono()} aria-label="Sair do painel" className="grid size-11 place-items-center rounded-full hover:bg-white/10"><LogOut size={19} /></button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6"><Outlet /></main>
      <AvisoGeral />
    </div>
  )
}
