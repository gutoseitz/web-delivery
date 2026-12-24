import { X } from 'lucide-react'
import { useState } from 'react'
import { ADICIONAIS } from '@comum/cardapio.ts'
import { reais } from '@comum/dinheiro.ts'
import { precoUnitario } from '@comum/precos.ts'
import { useCarrinho } from '../store/carrinho'
import type { Produto } from '@comum/tipos.ts'
import { BurgerArt } from './BurgerArt'
import { Foto } from './Foto'
import { Modal } from './Modal'
import { Quantidade } from './Quantidade'

export function ProdutoModal({ produto, aoFechar }: { produto: Produto; aoFechar: () => void }) {
  const { adicionar, abrir } = useCarrinho()
  const [sem, setSem] = useState<string[]>([])
  const [mais, setMais] = useState<string[]>([])
  const [observacao, setObservacao] = useState('')
  const [quantidade, setQuantidade] = useState(1)

  const ingredientes = produto.ingredientes ?? []
  const removiveis = ingredientes.filter((i) => i.removivel)
  const camadas = [
    ...ingredientes.slice(0, -1).filter((i) => !sem.includes(i.id)),
    ...ADICIONAIS.filter((a) => mais.includes(a.id)),
    ...ingredientes.slice(-1),
  ]
  const alternar = (lista: string[], id: string) => lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]

  const linha = 'flex min-h-12 cursor-pointer items-center gap-3 border-b border-linha py-2 last:border-0'
  const caixa = 'size-5 shrink-0 accent-tomate'

  return (
    <Modal rotulo={produto.nome} aoFechar={aoFechar}
      className="mt-auto mb-0 max-h-[94dvh] w-full max-w-none overflow-hidden rounded-t-3xl bg-white sm:m-auto sm:max-w-4xl sm:rounded-3xl">
      <form
        className="flex max-h-[94dvh] flex-col sm:max-h-[86dvh] sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault()
          adicionar({ produtoId: produto.id, quantidade, semIngredientes: sem, adicionais: mais, observacao: observacao.trim() })
          aoFechar()
          abrir(true)
        }}
      >
        <div className="flex h-44 shrink-0 bg-fundo sm:h-auto sm:min-h-120 sm:w-1/2 sm:flex-col">
          <Foto produto={produto} largura={450} className="min-h-0 w-full min-w-0 flex-1 sm:h-0" />
          {produto.figura === 'burger' && (
            <div className="flex min-w-0 flex-1 flex-col items-center p-3 sm:max-h-64 sm:p-5">
              <p className="text-sm font-semibold">Sua montagem</p>
              <BurgerArt camadas={camadas} folga={2} alturaMinima={160} className="min-h-0 w-full flex-1" />
            </div>
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-display text-3xl">{produto.nome}</h2>
              <button type="button" onClick={aoFechar} aria-label="Fechar" className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-fundo"><X /></button>
            </div>
            <p className="mt-1 text-tinta-suave">{produto.descricao}</p>

            {removiveis.length > 0 && (
              <fieldset className="mt-6">
                <legend className="font-bold">Vem com</legend>
                {removiveis.map((i) => (
                  <label key={i.id} className={linha}>
                    <input type="checkbox" className={caixa} checked={!sem.includes(i.id)} onChange={() => setSem((s) => alternar(s, i.id))} />
                    <span className={sem.includes(i.id) ? 'text-tinta-suave line-through' : ''}>{i.nome}</span>
                  </label>
                ))}
              </fieldset>
            )}
            {produto.figura === 'burger' && (
              <fieldset className="mt-6">
                <legend className="font-bold">Coloque mais</legend>
                {ADICIONAIS.map((a) => (
                  <label key={a.id} className={linha}>
                    <input type="checkbox" className={caixa} checked={mais.includes(a.id)} onChange={() => setMais((s) => alternar(s, a.id))} />
                    <span className="flex-1">{a.nome}</span>
                    <span className="text-tinta-suave tabular-nums">+ {reais(a.preco)}</span>
                  </label>
                ))}
              </fieldset>
            )}
            <label className="mt-6 block">
              <span className="font-bold">Observação</span>
              <textarea className="campo mt-1.5" rows={2} maxLength={140} value={observacao} onChange={(e) => setObservacao(e.target.value)} />
            </label>
          </div>

          <div className="flex items-center gap-3 border-t border-linha p-4 sm:px-7">
            <Quantidade valor={quantidade} aoMudar={setQuantidade} nome={produto.nome} />
            <button className="botao botao-primario flex-1 px-3" disabled={!produto.disponivel}>
              Adicionar <span className="tabular-nums">{reais(precoUnitario(produto, mais) * quantidade)}</span>
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
