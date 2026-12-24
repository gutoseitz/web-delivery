import { Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { lerReais, reais } from '@comum/dinheiro.ts'
import type { GrupoOpcoes } from '@comum/tipos.ts'
import { useLoja } from '../store/loja'
import { Aviso, Campo } from './Campo'
import { Modal } from './Modal'

const novaOpcao = () => ({ id: crypto.randomUUID(), nome: '', preco: '' })

function FormularioGrupo({ grupo, aoFechar }: { grupo?: GrupoOpcoes; aoFechar: () => void }) {
  const { salvarGrupo, excluirGrupo } = useLoja()
  const [opcoes, setOpcoes] = useState(() => grupo
    ? grupo.opcoes.map((o) => ({ ...o, preco: o.preco ? (o.preco / 100).toFixed(2).replace('.', ',') : '' }))
    : [novaOpcao(), novaOpcao()])
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const titulo = grupo ? `Editar ${grupo.nome}` : 'Novo grupo de opções'
  const mudar = (id: string, parte: { nome?: string; preco?: string }) => setOpcoes((os) => os.map((o) => (o.id === id ? { ...o, ...parte } : o)))

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const dados = new FormData(e.currentTarget)
    const nome = String(dados.get('nome') ?? '').trim()
    const maximo = Number(dados.get('maximo'))
    if (!nome) return setErro('Preencha o nome do grupo.')
    const lidas = opcoes.filter((o) => o.nome.trim()).map((o) => ({ id: o.id, nome: o.nome.trim(), preco: o.preco.trim() ? lerReais(o.preco) : 0 }))
    if (lidas.length === 0) return setErro('Escreva pelo menos uma opção.')
    const invalida = lidas.find((o) => o.preco === null)
    if (invalida) return setErro(`Escreva o preço de ${invalida.nome} assim: 4,50. Vazio é grátis.`)
    // Mantém um mínimo maior que 1 já gravado; aqui a tela só liga e desliga a obrigação.
    const minimo = dados.has('obrigatorio') ? Math.min(Math.max(grupo?.minimo ?? 1, 1), maximo, lidas.length) : 0
    setEnviando(true)
    const r = await salvarGrupo(grupo?.id, { nome, minimo, maximo, opcoes: lidas.map((o) => ({ ...o, preco: o.preco ?? 0 })) })
    setEnviando(false)
    if (r.ok) aoFechar()
    else setErro(r.erro)
  }

  return (
    <Modal rotulo={titulo} aoFechar={aoFechar} className="m-auto max-h-[94dvh] w-[min(34rem,calc(100%-2rem))] overflow-y-auto rounded-3xl bg-white">
      <form onSubmit={salvar} className="grid gap-4 p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold">{titulo}</h2>
          <button type="button" onClick={aoFechar} aria-label="Fechar" className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-fundo"><X /></button>
        </div>
        <Campo rotulo="Nome do grupo" name="nome" required maxLength={40} defaultValue={grupo?.nome} />
        <div className="grid items-end gap-4 sm:grid-cols-2">
          <Campo rotulo="Quantas opções pode marcar" name="maximo" type="number" required min={1} max={20} defaultValue={grupo?.maximo ?? 1} />
          <label className="flex min-h-11 cursor-pointer items-center gap-2">
            <input type="checkbox" name="obrigatorio" className="size-5 accent-tomate" defaultChecked={(grupo?.minimo ?? 0) > 0} />Escolha obrigatória
          </label>
        </div>
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Opções e preço a mais (vazio é grátis)</legend>
          <ul className="grid gap-2">
            {opcoes.map((o, i) => (
              <li key={o.id} className="flex flex-wrap gap-2 max-sm:border-b max-sm:border-linha max-sm:pb-2 sm:flex-nowrap">
                <input className="campo min-w-0 basis-full sm:flex-1 sm:basis-0" aria-label={`Nome da opção ${i + 1}`} maxLength={60} value={o.nome} onChange={(e) => mudar(o.id, { nome: e.target.value })} />
                <input className="campo flex-1 text-right sm:w-24 sm:flex-none tabular-nums" aria-label={`Preço da opção ${i + 1}`} inputMode="decimal" placeholder="0,00" value={o.preco} onChange={(e) => mudar(o.id, { preco: e.target.value })} />
                <button type="button" aria-label={`Remover opção ${i + 1}`} onClick={() => setOpcoes((os) => os.filter((x) => x.id !== o.id))}
                  className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-fundo"><Trash2 size={18} /></button>
              </li>
            ))}
          </ul>
          <button type="button" className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold" onClick={() => setOpcoes((os) => [...os, novaOpcao()])}><Plus size={18} />Outra opção</button>
        </fieldset>
        {erro && <Aviso>{erro}</Aviso>}
        <div className="flex gap-3">
          <button className="botao botao-primario flex-1" disabled={enviando}>Salvar</button>
          {grupo && (
            <button type="button" className="botao text-tomate hover:bg-tomate-claro"
              onClick={() => { if (confirm(`Excluir ${grupo.nome}? O grupo sai de todos os produtos.`)) { void excluirGrupo(grupo.id); aoFechar() } }}>Excluir</button>
          )}
        </div>
      </form>
    </Modal>
  )
}

/** Ponto da carne, molhos, bordas... Cada grupo pode ser ligado a vários produtos. */
export function SecaoGrupos() {
  const { grupos, produtos } = useLoja()
  const [aberto, setAberto] = useState<GrupoOpcoes | 'novo' | null>(null)
  return (
    <section className="mt-5 rounded-2xl bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Opções dos produtos</h2>
          <p className="text-tinta-suave">O que o cliente escolhe dentro do produto. Para ligar um grupo, edite o produto.</p>
        </div>
        <button className="botao botao-contorno" onClick={() => setAberto('novo')}><Plus size={18} />Novo grupo</button>
      </div>
      <ul className="mt-2">
        {grupos.map((g) => {
          const usos = produtos.filter((p) => p.grupos?.includes(g.id)).length
          return (
            <li key={g.id} className="flex items-center gap-4 border-b border-linha py-3 last:border-0">
              <div className="min-w-0 flex-1 break-words">
                <p className="font-semibold">{g.nome}</p>
                <p className="text-tinta-suave">{g.opcoes.map((o) => (o.preco ? `${o.nome} (+ ${reais(o.preco)})` : o.nome)).join(', ')}</p>
                <p className="text-sm text-tinta-suave">{g.minimo > 0 ? 'Obrigatório' : 'Opcional'}, até {g.maximo}. Em {usos} {usos === 1 ? 'produto' : 'produtos'}.</p>
              </div>
              <button onClick={() => setAberto(g)} aria-label={`Editar ${g.nome}`} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-fundo"><Pencil size={18} /></button>
            </li>
          )
        })}
      </ul>
      {aberto && <FormularioGrupo grupo={aberto === 'novo' ? undefined : aberto} aoFechar={() => setAberto(null)} />}
    </section>
  )
}
