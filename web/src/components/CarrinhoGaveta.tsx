import { X } from 'lucide-react'
import { useNavigate } from 'react-router'
import { reais } from '@comum/dinheiro.ts'
import { calcularSubtotal, precoUnitario } from '@comum/precos.ts'
import { detalhesItem } from '../lib/textos'
import { useCarrinho } from '../store/carrinho'
import { useLoja } from '../store/loja'
import { Foto } from './Foto'
import { Modal } from './Modal'
import { Quantidade } from './Quantidade'

export function CarrinhoGaveta() {
  const { itens, aberto, abrir, mudarQuantidade } = useCarrinho()
  const produtos = useLoja((s) => s.produtos)
  const grupos = useLoja((s) => s.grupos)
  const lojaAberta = useLoja((s) => s.aberta && s.loja.modulos.delivery)
  const navegar = useNavigate()
  if (!aberto) return null
  const fechar = () => abrir(false)

  return (
    <Modal rotulo="Carrinho" aoFechar={fechar} className="mr-0 ml-auto h-dvh max-h-none w-full max-w-md bg-white">
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between border-b border-linha py-3 pr-3 pl-5">
          <h2 className="font-display text-2xl">Seu pedido</h2>
          <button onClick={fechar} aria-label="Fechar carrinho" className="grid size-11 place-items-center rounded-full hover:bg-fundo"><X /></button>
        </header>
        {itens.length === 0 ? (
          <div className="m-auto max-w-64 p-6 text-center">
            <p className="text-lg font-bold">Nada por aqui ainda</p>
            <p className="mt-1 mb-5 text-tinta-suave">Escolha algo no cardápio e monte do seu jeito.</p>
            <button className="botao botao-escuro" onClick={fechar}>Ver cardápio</button>
          </div>
        ) : (
          <>
            <ul className="flex-1 overflow-y-auto px-5">
              {itens.map((item) => {
                const produto = produtos.find((p) => p.id === item.produtoId)
                if (!produto) {
                  return (
                    <li key={item.id} className="flex items-center justify-between gap-4 border-b border-linha py-4">
                      <span className="font-semibold text-tomate">Este item saiu do cardápio.</span>
                      <button className="min-h-11 px-2 font-semibold underline underline-offset-4" onClick={() => mudarQuantidade(item.id, 0)}>Remover</button>
                    </li>
                  )
                }
                const detalhes = detalhesItem(item, produto, grupos)
                return (
                  <li key={item.id} className="flex gap-4 border-b border-linha py-4">
                    <Foto produto={produto} largura={80} className="size-20 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold">{produto.nome}</p>
                      {detalhes && <p className="text-sm break-words text-tinta-suave">{detalhes}</p>}
                      {!produto.disponivel && <p className="text-sm font-semibold text-tomate">Acabou. Remova para continuar.</p>}
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        <Quantidade valor={item.quantidade} minimo={0} nome={produto.nome} aoMudar={(n) => mudarQuantidade(item.id, n)} />
                        <span className="font-semibold tabular-nums">{reais(precoUnitario(produto, item, grupos) * item.quantidade)}</span>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
            <footer className="border-t border-linha p-5">
              <p className="mb-3 flex justify-between text-lg font-bold">Itens <span className="tabular-nums">{reais(calcularSubtotal(itens, produtos, grupos))}</span></p>
              {!lojaAberta && <p className="mb-3 text-sm text-tinta-suave">A loja não está recebendo pedidos agora. Seu carrinho fica guardado.</p>}
              <button className="botao botao-primario w-full" disabled={!lojaAberta} onClick={() => { fechar(); navegar('/finalizar') }}>
                Continuar para a entrega
              </button>
            </footer>
          </>
        )}
      </div>
    </Modal>
  )
}
