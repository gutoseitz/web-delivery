import { useEffect } from 'react'
import { createBrowserRouter, Link, RouterProvider } from 'react-router'
import { LojaLayout } from './components/LojaLayout'
import { PainelLayout } from './components/PainelLayout'
import { Acesso } from './pages/loja/Acesso'
import { Cardapio } from './pages/loja/Cardapio'
import { Conta } from './pages/loja/Conta'
import { Finalizar } from './pages/loja/Finalizar'
import { AcompanharPedido, MeusPedidos } from './pages/loja/Pedidos'
import { PainelCardapio } from './pages/painel/PainelCardapio'
import { PainelCupons } from './pages/painel/PainelCupons'
import { PainelLoja } from './pages/painel/PainelLoja'
import { PainelCaixa } from './pages/painel/PainelCaixa'
import { PainelConta } from './pages/painel/PainelConta'
import { PainelEquipe } from './pages/painel/PainelEquipe'
import { PainelHistorico } from './pages/painel/PainelHistorico'
import { PainelSalao } from './pages/painel/PainelSalao'
import { PainelVendas } from './pages/painel/PainelVendas'
import { PainelPedidos } from './pages/painel/PainelPedidos'
import { useLoja } from './store/loja'

function NaoEncontrada() {
  return (
    <div className="mx-auto max-w-md px-4 pt-20 text-center">
      <h1 className="font-display text-3xl">Essa página não existe</h1>
      <Link to="/" className="botao botao-primario mt-6">Ver cardápio</Link>
    </div>
  )
}

const rotas = createBrowserRouter([
  {
    element: <LojaLayout />,
    children: [
      { path: '/', element: <Cardapio /> },
      { path: '/entrar', element: <Acesso modo="entrar" /> },
      { path: '/cadastro', element: <Acesso modo="cadastro" /> },
      { path: '/finalizar', element: <Finalizar /> },
      { path: '/pedidos', element: <MeusPedidos /> },
      { path: '/pedidos/:id', element: <AcompanharPedido /> },
      { path: '/conta', element: <Conta /> },
      { path: '*', element: <NaoEncontrada /> },
    ],
  },
  {
    path: '/painel',
    element: <PainelLayout />,
    children: [
      { index: true, element: <PainelPedidos /> },
      { path: 'cardapio', element: <PainelCardapio /> },
      { path: 'cupons', element: <PainelCupons /> },
      { path: 'loja', element: <PainelLoja /> },
      { path: 'salao', element: <PainelSalao /> },
      { path: 'salao/mesa/:mesaId', element: <PainelConta /> },
      { path: 'salao/historico', element: <PainelHistorico /> },
      { path: 'salao/balcao', element: <PainelConta /> },
      { path: 'salao/conta/:comandaId', element: <PainelConta /> },
      { path: 'caixa', element: <PainelCaixa /> },
      { path: 'vendas', element: <PainelVendas /> },
      { path: 'equipe', element: <PainelEquipe /> },
    ],
  },
], { basename: import.meta.env.BASE_URL })

export function App() {
  const { situacao, carregar } = useLoja()
  useEffect(() => { void carregar() }, [carregar])
  if (situacao === 'pronta') return <RouterProvider router={rotas} />
  return (
    <main className="grid min-h-dvh place-items-center p-6 text-center">
      {situacao === 'carregando'
        ? <p role="status" className="text-lg font-semibold">Abrindo a loja...</p>
        : (
          <div>
            <h1 className="font-display text-3xl">Não consegui abrir a loja</h1>
            <p className="mt-2 mb-6 text-tinta-suave">Confira a internet e tente de novo.</p>
            <button className="botao botao-primario" onClick={() => void carregar()}>Tentar de novo</button>
          </div>
        )}
    </main>
  )
}
