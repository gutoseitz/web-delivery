import { X } from 'lucide-react'
import { useRef, useState } from 'react'
import { ADICIONAIS } from '@comum/cardapio.ts'
import { reais } from '@comum/dinheiro.ts'
import { escolhasDoItem, precoUnitario } from '@comum/precos.ts'
import { useCarrinho } from '../store/carrinho'
import { useLoja } from '../store/loja'
import type { GrupoOpcoes, ItemCarrinho, Produto } from '@comum/tipos.ts'
import { BurgerArt } from './BurgerArt'
import { Foto } from './Foto'
import { Modal } from './Modal'
import { Quantidade } from './Quantidade'

const linha = 'flex min-h-12 cursor-pointer items-center gap-3 border-b border-linha py-2 last:border-0 has-disabled:cursor-not-allowed has-disabled:opacity-50'
const caixa = 'size-5 shrink-0 accent-tomate'

function regra({ minimo, maximo }: GrupoOpcoes): string {
  if (minimo > 0) return minimo === maximo ? `Obrigatório, escolha ${minimo}` : `Obrigatório, escolha de ${minimo} a ${maximo}`
  return maximo === 1 ? 'Opcional, escolha 1' : `Opcional, até ${maximo}`
}

function Grupo({ grupo, marcadas, falta, aoMudar }: { grupo: GrupoOpcoes; marcadas: string[]; falta: boolean; aoMudar: (ids: string[]) => void }) {
  const unica = grupo.maximo === 1
  function clicar(id: string) {
    if (marcadas.includes(id)) aoMudar(marcadas.filter((x) => x !== id))
    else aoMudar(unica ? [id] : [...marcadas, id])
  }
  return (
    <fieldset id={`grupo-${grupo.id}`} className={`mt-6 scroll-mt-4 ${falta ? 'rounded-xl outline-3 outline-offset-8 outline-tomate' : ''}`}>
      <legend className="font-bold">{grupo.nome}</legend>
      <p className={`text-sm ${falta ? 'font-semibold text-tomate' : 'text-tinta-suave'}`}>{regra(grupo)}</p>
      {grupo.opcoes.map((o) => (
        <label key={o.id} className={linha}>
          <input type={unica && grupo.minimo === 1 ? 'radio' : 'checkbox'} name={`grupo-${grupo.id}`} className={caixa} checked={marcadas.includes(o.id)}
            disabled={!unica && marcadas.length >= grupo.maximo && !marcadas.includes(o.id)} onChange={() => clicar(o.id)} />
          <span className="flex-1">{o.nome}</span>
          {o.preco > 0 && <span className="text-tinta-suave tabular-nums">+ {reais(o.preco)}</span>}
        </label>
      ))}
    </fieldset>
  )
}

interface Props {
  produto: Produto
  aoFechar: () => void
  /** No painel, recebe o item no lugar do carrinho da loja. */
  aoAdicionar?: (item: Omit<ItemCarrinho, 'id'>) => void
}

export function ProdutoModal({ produto, aoFechar, aoAdicionar }: Props) {
  const { adicionar, abrir } = useCarrinho()
  const todosGrupos = useLoja((s) => s.grupos)
  const corpo = useRef<HTMLDivElement>(null)
  const [escolhas, setEscolhas] = useState<Record<string, string[]>>({})
  const [tentou, setTentou] = useState(false)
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

  const grupos = escolhasDoItem(produto, escolhas, todosGrupos)
  const faltando = grupos.filter((g) => g.marcadas.length < g.grupo.minimo).map((g) => g.grupo.id)
  const desenhar = (obrigatorios: boolean) => grupos.filter((g) => g.grupo.minimo > 0 === obrigatorios).map(({ grupo, marcadas }) => (
    <Grupo key={grupo.id} grupo={grupo} marcadas={marcadas.map((o) => o.id)} falta={tentou && faltando.includes(grupo.id)}
      aoMudar={(ids) => setEscolhas((e) => ({ ...e, [grupo.id]: ids }))} />
  ))

  return (
    <Modal rotulo={produto.nome} aoFechar={aoFechar}
      className="mt-auto mb-0 max-h-[94dvh] w-full max-w-none overflow-hidden rounded-t-3xl bg-white sm:m-auto sm:max-w-4xl sm:rounded-3xl">
      <form
        className="flex max-h-[94dvh] flex-col sm:max-h-[86dvh] sm:flex-row baixa:max-h-[96dvh]"
        onSubmit={(e) => {
          e.preventDefault()
          if (faltando.length > 0) {
            setTentou(true)
            const grupo = corpo.current?.querySelector(`#grupo-${CSS.escape(faltando[0])}`)
            grupo?.scrollIntoView({ block: 'center' })
            grupo?.querySelector('input')?.focus({ preventScroll: true })
            return
          }
          // Só as opções que ainda existem, caso o dono tenha mudado o grupo com a tela aberta.
          const validas = Object.fromEntries(grupos.map((g) => [g.grupo.id, g.marcadas.map((o) => o.id)]))
          const item = { produtoId: produto.id, quantidade, semIngredientes: sem, adicionais: mais, escolhas: validas, observacao: observacao.trim() }
          aoFechar()
          if (aoAdicionar) return aoAdicionar(item)
          adicionar(item)
          abrir(true)
        }}
      >
        <div className="flex h-44 shrink-0 bg-fundo sm:h-auto sm:min-h-120 sm:w-1/2 baixa:min-h-0 sm:flex-col">
          <Foto produto={produto} largura={450} className="min-h-0 w-full min-w-0 flex-1 sm:h-0" />
          {produto.figura === 'burger' && (
            <div className="flex min-w-0 flex-1 flex-col items-center p-3 sm:max-h-64 sm:p-5 sm:baixa:hidden">
              <p className="text-sm font-semibold">Sua montagem</p>
              <BurgerArt camadas={camadas} folga={2} alturaMinima={160} className="min-h-0 w-full flex-1" />
            </div>
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <div ref={corpo} className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <h2 className="font-display text-3xl">{produto.nome}</h2>
              <button type="button" onClick={aoFechar} aria-label="Fechar" className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-fundo"><X /></button>
            </div>
            <p className="mt-1 text-tinta-suave">{produto.descricao}</p>

            {desenhar(true)}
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
            {desenhar(false)}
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
              Adicionar <span className="tabular-nums">{reais(precoUnitario(produto, { adicionais: mais, escolhas }, todosGrupos) * quantidade)}</span>
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
