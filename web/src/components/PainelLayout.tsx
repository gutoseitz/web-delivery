import { ClipboardList, LogOut, Store, TicketPercent, UtensilsCrossed } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { useLoja } from '../store/loja'
import { DEMONSTRACAO } from '../config/modo'
import { AvisoGeral } from './AvisoGeral'
import { Aviso, Campo } from './Campo'
import { Marca } from './Marca'

const LINKS = [
  { para: '/painel', nome: 'Pedidos', Icone: ClipboardList },
  { para: '/painel/cardapio', nome: 'Cardápio', Icone: UtensilsCrossed },
  { para: '/painel/cupons', nome: 'Cupons', Icone: TicketPercent },
  { para: '/painel/loja', nome: 'Loja', Icone: Store },
]

function EntrarPainel() {
  const entrarDono = useLoja((s) => s.entrarDono)
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const dados = new FormData(e.currentTarget)
    setErro(null)
    setEnviando(true)
    const r = await entrarDono(String(dados.get('email') ?? ''), String(dados.get('senha') ?? ''))
    setEnviando(false)
    if (!r.ok) setErro(r.erro)
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-tinta p-4">
      <form onSubmit={entrar} className="grid w-full max-w-sm gap-4 rounded-3xl bg-white p-7">
        <Marca />
        <h1 className="mt-2 text-2xl font-bold">Painel da loja</h1>
        {DEMONSTRACAO
          ? <p className="text-tinta-suave">Nesta demonstração o painel abre sem senha e mostra só os pedidos feitos neste navegador.</p>
          : (
            <>
              <Campo rotulo="E-mail" name="email" type="email" autoComplete="username" required />
              <Campo rotulo="Senha" name="senha" type="password" autoComplete="current-password" required />
            </>
          )}
        {erro && <Aviso>{erro}</Aviso>}
        <button className="botao botao-primario w-full" disabled={enviando}>{DEMONSTRACAO ? 'Abrir painel' : 'Entrar'}</button>
        <Link to="/" className="py-2 text-center font-semibold underline underline-offset-4">Voltar para a loja</Link>
      </form>
    </main>
  )
}

export function PainelLayout() {
  const { donoLogado, sairDono, aberta, definirAberta } = useLoja()

  if (!donoLogado) return <EntrarPainel />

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
