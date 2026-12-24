import { ReceiptText, ShoppingBag, Store, User } from 'lucide-react'
import { Link, Outlet, ScrollRestoration } from 'react-router'
import { LOJA_DE_TESTE } from '../config/modo'
import { useCarrinho } from '../store/carrinho'
import { useLoja } from '../store/loja'
import { AvisoGeral } from './AvisoGeral'
import { CarrinhoGaveta } from './CarrinhoGaveta'
import { Marca } from './Marca'

export function LojaLayout() {
  const { aberta, cliente, equipe, loja } = useLoja()
  const { itens, abrir } = useCarrinho()
  const quantidade = itens.reduce((s, i) => s + i.quantidade, 0)
  const item = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 font-semibold hover:bg-fundo'

  return (
    <div className="flex min-h-dvh flex-col">
      {LOJA_DE_TESTE && <p className="bg-tomate-claro px-4 py-2 text-center text-sm font-medium text-tomate-escuro">Site de demonstração: os pedidos não são reais e nada é entregue ou cobrado.</p>}
      {!loja.modulos.delivery && <p className="bg-tinta px-4 py-2 text-center text-sm font-medium text-white">Veja o cardápio e peça no balcão ou com o garçom. Não estamos recebendo pedidos pelo site.</p>}
      {loja.modulos.delivery && !aberta && <p className="bg-tinta px-4 py-2 text-center text-sm font-medium text-white">Estamos fechados agora. Dá para ver o cardápio e montar o carrinho.</p>}
      <header className="sticky top-0 z-20 border-b border-linha bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-1 px-4 sm:px-6">
          <Link to="/" aria-label={`${loja.nome}, página inicial`} className="mr-auto min-w-0"><Marca /></Link>
          {/* Quem já entrou como cliente não precisa do atalho do dono. */}
          {(equipe || !cliente) && (
            <Link to={equipe ? '/painel' : '/entrar?como=dono'} className={item} aria-label={equipe ? 'Abrir o painel' : 'Entrar como dono da loja'}>
              <Store size={20} /><span className="hidden sm:inline">{equipe ? 'Painel' : 'Dono da loja'}</span>
            </Link>
          )}
          {cliente && (
            <Link to="/pedidos" className={`${item} ${equipe ? 'max-sm:hidden' : ''}`} aria-label="Meus pedidos"><ReceiptText size={20} /><span className="hidden sm:inline">Meus pedidos</span></Link>
          )}
          <Link to={cliente ? '/conta' : '/entrar'} className={item} aria-label={cliente ? 'Minha conta' : 'Entrar'}>
            <User size={20} /><span className="hidden max-w-32 truncate sm:inline">{cliente ? cliente.nome.split(' ')[0] : 'Entrar'}</span>
          </Link>
          <button onClick={() => abrir(true)} className="botao botao-escuro ml-1 px-3 min-[375px]:px-4" aria-label={`Abrir carrinho, ${quantidade} ${quantidade === 1 ? 'item' : 'itens'}`}>
            <ShoppingBag size={20} /><span className="tabular-nums">{quantidade}</span>
          </button>
        </div>
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="mt-16 bg-tinta text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 sm:px-6">
          <Marca />
          <Link to="/painel" className="py-2 text-white/80 underline-offset-4 hover:underline">Área da loja</Link>
        </div>
      </footer>
      <AvisoGeral />
      <CarrinhoGaveta />
      {/* Ao abrir direto pelo endereço a chave é sempre 'default'; o caminho evita herdar a rolagem de outra página. */}
      <ScrollRestoration getKey={(l) => (l.key === 'default' ? l.pathname : l.key)} />
    </div>
  )
}
