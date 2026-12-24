import { Armchair, Banknote, ChartColumn, ClipboardList, LogOut, Store, TicketPercent, Users, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { NOME_PAPEL } from '@comum/salao.ts'
import type { Papel } from '@comum/tipos.ts'
import { COM_API } from '../config/modo'
import { useEffect, useRef } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router'
import { useLoja } from '../store/loja'
import { ImpressoraAutomatica } from './ImpressaoAutomatica'
import { Impressao } from './Impressao'
import { AvisoGeral } from './AvisoGeral'
import { Marca } from './Marca'

interface Pagina { para: string; nome: string; Icone: LucideIcon; papeis: Papel[]; salao?: boolean }

const TODOS: Papel[] = ['dono', 'caixa', 'garcom']
const PAGINAS: Pagina[] = [
  { para: '/painel', nome: 'Pedidos', Icone: ClipboardList, papeis: TODOS },
  { para: '/painel/salao', nome: 'Salão', Icone: Armchair, papeis: TODOS, salao: true },
  { para: '/painel/caixa', nome: 'Caixa', Icone: Banknote, papeis: ['dono', 'caixa'], salao: true },
  { para: '/painel/vendas', nome: 'Vendas', Icone: ChartColumn, papeis: ['dono'], salao: true },
  { para: '/painel/cardapio', nome: 'Cardápio', Icone: UtensilsCrossed, papeis: ['dono'] },
  { para: '/painel/cupons', nome: 'Cupons', Icone: TicketPercent, papeis: ['dono'] },
  { para: '/painel/equipe', nome: 'Equipe', Icone: Users, papeis: ['dono'], salao: true },
  { para: '/painel/loja', nome: 'Loja', Icone: Store, papeis: ['dono'] },
]

export function PainelLayout() {
  const { pathname } = useLocation()
  const faixa = useRef<HTMLElement>(null)
  // No celular o menu rola para o lado: traz a página atual para a vista.
  useEffect(() => {
    const f = faixa.current
    const atual = f?.querySelector<HTMLElement>('[aria-current=page]')
    if (f && atual) f.scrollLeft = atual.offsetLeft - (f.clientWidth - atual.offsetWidth) / 2
  }, [pathname])
  const { equipe, loja, sairDono, aberta, definirAberta } = useLoja()

  if (!equipe) return <Navigate to="/entrar?como=dono" replace />
  const paginas = PAGINAS.filter((p) => p.papeis.includes(equipe.papel) && (!p.salao || (COM_API && loja.modulos.salao)))
  // A página mais específica que contém o endereço; quem não pode vê-la volta para os pedidos.
  const daVez = PAGINAS.filter((p) => pathname === p.para || pathname.startsWith(`${p.para}/`)).at(-1)
  if (daVez && !paginas.includes(daVez)) return <Navigate to="/painel" replace />
  const gerencia = equipe.papel !== 'garcom'

  return (
    <div className="min-h-dvh bg-fundo">
      <header className="bg-tinta text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 px-4 sm:px-6 md:gap-x-6">
          <Link to="/" aria-label="Ver loja" className="min-w-0 flex-1 py-3 md:flex-none"><Marca /></Link>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-white/80 sm:inline">{equipe.nome}{equipe.nome !== NOME_PAPEL[equipe.papel] && `, ${NOME_PAPEL[equipe.papel].toLowerCase()}`}</span>
            {gerencia && loja.modulos.delivery && <button role="switch" aria-checked={aberta} onClick={() => void definirAberta(!aberta)} className="flex min-h-11 items-center gap-2 rounded-full px-2 font-semibold">
              <span className={`flex h-6 w-11 rounded-full p-0.5 transition-colors ${aberta ? 'bg-[#5cb85c]' : 'bg-white/30'}`}>
                <span className={`size-5 rounded-full bg-white transition-transform ${aberta ? 'translate-x-5' : ''}`} />
              </span>
              <span className="max-[374px]:sr-only"><span className="sr-only sm:not-sr-only">Site </span>{aberta ? 'aberto' : 'fechado'}</span>
            </button>}
            <button onClick={() => void sairDono()} aria-label="Sair do painel" className="grid size-11 place-items-center rounded-full hover:bg-white/10"><LogOut size={19} /></button>
          </div>
        </div>
        <nav aria-label="Painel" className="mx-auto flex max-w-7xl rola-lado px-2 sm:px-4" ref={faixa}>
          {paginas.map(({ para, nome, Icone }) => (
            <NavLink key={para} to={para} end={para === '/painel'} className={({ isActive }) =>
              `flex h-14 min-w-18 flex-1 shrink-0 flex-col items-center justify-center gap-0.5 border-b-4 px-2 text-sm font-semibold md:h-12 md:flex-none md:flex-row md:gap-2 md:px-3.5 md:text-base ${isActive ? 'border-white' : 'border-transparent text-white/75 hover:text-white'}`}>
              <Icone size={18} className="shrink-0" />{nome}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6"><Outlet /></main>
      <AvisoGeral />
      <Impressao />
      {gerencia && <ImpressoraAutomatica />}
    </div>
  )
}
