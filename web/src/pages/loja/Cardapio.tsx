import { useState } from 'react'
import { BurgerArt } from '../../components/BurgerArt'
import { Figura } from '../../components/Figura'
import { ProdutoModal } from '../../components/ProdutoModal'
import { CATEGORIAS } from '../../config/cardapio'
import { reais } from '../../lib/dinheiro'
import { useLoja } from '../../store/loja'
import type { Produto, TipoCamada } from '../../types'

const HEROI: TipoCamada[] = ['base', 'molho', 'alface', 'tomate', 'smash', 'cheddar', 'smash', 'cheddar', 'bacon', 'cebola', 'topo']
const camadasHeroi = HEROI.map((camada, i) => ({ id: String(i), camada }))

export function Cardapio() {
  const { loja, produtos } = useLoja()
  const [aberto, setAberto] = useState<Produto | null>(null)

  return (
    <>
      <section className="overflow-hidden bg-mostarda">
        <div className="mx-auto grid max-w-6xl items-center gap-6 px-4 pt-8 pb-10 sm:px-6 md:grid-cols-[1.15fr_1fr] md:pt-10 md:pb-14">
          <div>
            <h1 className="font-display text-5xl leading-[0.98] sm:text-6xl lg:text-7xl">{loja.chamada}</h1>
            <p className="mt-5 max-w-md text-lg">
              {loja.apresentacao} Entrega em {loja.tempoEntrega}, {loja.frete ? `por ${reais(loja.frete)}` : 'grátis'}.
            </p>
            <a href={`#${CATEGORIAS[0].id}`} className="botao botao-primario mt-7 px-7 text-lg">Montar meu pedido</a>
          </div>
          <BurgerArt camadas={camadasHeroi} folga={9} className="mx-auto h-64 w-full sm:h-80 md:h-105" />
        </div>
      </section>

      <nav aria-label="Categorias" className="sticky top-16 z-10 border-b border-linha bg-white">
        <ul className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 sm:px-4">
          {CATEGORIAS.map((c) => (
            <li key={c.id}><a href={`#${c.id}`} className="flex h-12 items-center rounded-lg px-3 font-semibold whitespace-nowrap hover:bg-fundo">{c.nome}</a></li>
          ))}
        </ul>
      </nav>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {CATEGORIAS.filter((c) => c.destaque).map((c) => (
        <section key={c.id} id={c.id} className="scroll-mt-28 pt-10">
          <h2 className="font-display text-3xl">{c.nome}</h2>
          <ul className="mt-5 grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {produtos.filter((p) => p.categoria === c.id).map((p) => (
              <li key={p.id}>
                <button onClick={() => setAberto(p)} disabled={!p.disponivel} className="group block w-full text-left disabled:opacity-60">
                  <span className="flex h-52 items-center justify-center rounded-3xl bg-mostarda-clara p-6 transition-colors group-enabled:group-hover:bg-mostarda">
                    <Figura produto={p} className="h-full w-full" />
                  </span>
                  <span className="mt-3 flex items-baseline justify-between gap-3">
                    <span className="font-display text-2xl">{p.nome}</span>
                    <span className="font-bold tabular-nums">{p.disponivel ? reais(p.preco) : 'Acabou por hoje'}</span>
                  </span>
                  <span className="mt-1 block text-tinta-suave">{p.descricao}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        ))}

        <div className="mt-6 grid gap-x-12 lg:grid-cols-2">
          {CATEGORIAS.filter((c) => !c.destaque).map((c) => (
            <section key={c.id} id={c.id} className="scroll-mt-28 pt-10">
              <h2 className="font-display text-3xl">{c.nome}</h2>
              <ul className="mt-2">
                {produtos.filter((p) => p.categoria === c.id).map((p) => (
                  <li key={p.id} className="border-b border-linha">
                    <button onClick={() => setAberto(p)} disabled={!p.disponivel} className="flex w-full items-center gap-4 py-4 text-left enabled:hover:bg-fundo disabled:opacity-60">
                      <Figura produto={p} className="size-18 shrink-0" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-lg font-bold">{p.nome}</span>
                        <span className="block text-tinta-suave">{p.descricao}</span>
                      </span>
                      <span className="font-bold whitespace-nowrap tabular-nums">{p.disponivel ? reais(p.preco) : 'Acabou'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
      {aberto && <ProdutoModal produto={aberto} aoFechar={() => setAberto(null)} />}
    </>
  )
}
