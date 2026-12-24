import { useState } from 'react'
import { Foto, Imagem } from '../../components/Foto'
import { ProdutoModal } from '../../components/ProdutoModal'
import { CATEGORIAS } from '@comum/cardapio.ts'
import { reais } from '@comum/dinheiro.ts'
import { useLoja } from '../../store/loja'
import type { Produto } from '@comum/tipos.ts'

export function Cardapio() {
  const { loja, produtos } = useLoja()
  const [aberto, setAberto] = useState<Produto | null>(null)

  return (
    <>
      <section className="bg-tinta text-white md:relative">
        <Imagem src={loja.fotoCapa} largura={900} prioridade className="h-60 w-full sm:h-80 md:absolute md:inset-y-0 md:right-0 md:h-full md:w-1/2" />
        <div className="mx-auto max-w-6xl px-4 py-9 sm:px-6 md:flex md:min-h-120 md:items-center">
          <div className="md:w-1/2 md:pr-10">
            <h1 className="font-display text-4xl min-[375px]:text-5xl leading-[1.02] lg:text-6xl">{loja.chamada}</h1>
            <p className="mt-5 max-w-md text-lg">
              {loja.apresentacao} Entrega em {loja.tempoEntrega}, {loja.frete ? `por ${reais(loja.frete)}` : 'grátis'}.
            </p>
            <a href={`#${CATEGORIAS[0].id}`} className="botao botao-primario mt-7 px-7 text-lg">Montar meu pedido</a>
          </div>
        </div>
      </section>

      <nav aria-label="Categorias" className="sticky top-16 z-10 baixa:static border-b border-linha bg-white">
        <ul className="mx-auto flex max-w-6xl gap-1 rola-lado px-2 sm:px-4">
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
                  <span className="block overflow-hidden rounded-3xl">
                    <Foto produto={p} largura={450} className="block h-60 w-full transition-transform duration-300 group-enabled:group-hover:scale-104 motion-reduce:transition-none" />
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
                      <Foto produto={p} largura={112} className="size-24 shrink-0 rounded-2xl sm:size-28" />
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
