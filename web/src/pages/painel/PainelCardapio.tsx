import { Pencil, Plus, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { CATEGORIAS } from '@comum/cardapio.ts'
import { lerReais } from '@comum/dinheiro.ts'
import type { Produto } from '@comum/tipos.ts'
import { Aviso, Campo } from '../../components/Campo'
import { Foto } from '../../components/Foto'
import { Modal } from '../../components/Modal'
import { SecaoGrupos } from '../../components/SecaoGrupos'
import { useLoja } from '../../store/loja'

const editar = (centavos: number) => (centavos / 100).toFixed(2).replace('.', ',')

function Preco({ p }: { p: Produto }) {
  const mudar = useLoja((s) => s.mudarProduto)
  const [texto, setTexto] = useState(() => editar(p.preco))
  const [erro, setErro] = useState(false)

  function salvar() {
    const valor = lerReais(texto)
    if (!valor) return setErro(true)
    setErro(false)
    setTexto(editar(valor))
    if (valor !== p.preco) void mudar(p.id, { preco: valor })
  }

  return (
    <div>
      <label className="flex items-center gap-2">R$
        <input className="campo w-24 text-right tabular-nums" inputMode="decimal" aria-label={`Preço de ${p.nome}`} aria-invalid={erro} value={texto}
          onChange={(e) => setTexto(e.target.value)} onBlur={salvar} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      </label>
      {erro && <p role="alert" className="text-sm font-medium text-tomate">Use o formato 24,90</p>}
    </div>
  )
}

function Linha({ p, aoEditar }: { p: Produto; aoEditar: () => void }) {
  const mudar = useLoja((s) => s.mudarProduto)
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-linha py-3 last:border-0">
      <Foto produto={p} largura={64} className={`size-14 shrink-0 rounded-xl ${p.disponivel ? '' : 'opacity-40 grayscale'}`} />
      <span className="min-w-36 flex-1 font-semibold break-words">{p.nome}</span>
      {/* A chave recria o campo quando o preço muda por outro caminho. */}
      <Preco key={p.preco} p={p} />
      <label className="flex min-h-11 w-28 cursor-pointer items-center gap-2">
        <input type="checkbox" className="size-5 accent-alface" checked={p.disponivel} onChange={(e) => void mudar(p.id, { disponivel: e.target.checked })} />
        {p.disponivel ? 'Disponível' : 'Esgotado'}
      </label>
      <button onClick={aoEditar} aria-label={`Editar ${p.nome}`} className="grid size-11 place-items-center rounded-full hover:bg-fundo"><Pencil size={18} /></button>
    </li>
  )
}

function FormularioProduto({ produto, aoFechar }: { produto?: Produto; aoFechar: () => void }) {
  const { criarProduto, editarProduto, excluirProduto, grupos } = useLoja()
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const titulo = produto ? `Editar ${produto.nome}` : 'Novo produto'

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const dados = new FormData(e.currentTarget)
    const ler = (n: string) => String(dados.get(n) ?? '').trim()
    const preco = lerReais(ler('preco'))
    if (!preco) return setErro('Escreva o preço assim: 24,90.')
    const novo = { nome: ler('nome'), descricao: ler('descricao'), categoria: ler('categoria'), preco, foto: ler('foto') || undefined, grupos: dados.getAll('grupos').map(String) }
    if (!novo.nome || !novo.descricao) return setErro('Preencha o nome e a descrição.')
    setEnviando(true)
    const r = produto ? await editarProduto(produto.id, novo) : await criarProduto(novo)
    setEnviando(false)
    if (r.ok) aoFechar()
    else setErro(r.erro)
  }

  return (
    <Modal rotulo={titulo} aoFechar={aoFechar} className="m-auto max-h-[94dvh] w-[min(32rem,calc(100%-2rem))] overflow-y-auto rounded-3xl bg-white">
      <form onSubmit={salvar} className="grid gap-4 p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold">{titulo}</h2>
          <button type="button" onClick={aoFechar} aria-label="Fechar" className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-fundo"><X /></button>
        </div>
        <Campo rotulo="Nome" name="nome" required maxLength={60} defaultValue={produto?.nome} />
        <Campo rotulo="Descrição" name="descricao" required maxLength={160} defaultValue={produto?.descricao} />
        <div className="grid gap-4 sm:grid-cols-2">
          <label><span className="mb-1 block text-sm font-semibold">Categoria</span>
            <select name="categoria" className="campo" defaultValue={produto?.categoria}>
              {CATEGORIAS.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
          <Campo rotulo="Preço (R$)" name="preco" required inputMode="decimal" defaultValue={produto && editar(produto.preco)} />
        </div>
        <Campo rotulo="Endereço da foto (opcional)" name="foto" type="url" pattern="https://.*" maxLength={500} defaultValue={produto?.foto} dica="Link de uma imagem na internet, começando com https://." />
        {grupos.length > 0 && (
          <fieldset>
            <legend className="text-sm font-semibold">O cliente pode escolher</legend>
            {grupos.map((g) => (
              <label key={g.id} className="flex min-h-11 cursor-pointer items-center gap-2">
                <input type="checkbox" name="grupos" value={g.id} defaultChecked={produto?.grupos?.includes(g.id)} className="size-5 accent-tomate" />{g.nome}
              </label>
            ))}
          </fieldset>
        )}
        {erro && <Aviso>{erro}</Aviso>}
        <div className="flex gap-3">
          <button className="botao botao-primario flex-1" disabled={enviando}>Salvar</button>
          {produto && (
            <button type="button" className="botao text-tomate hover:bg-tomate-claro"
              onClick={() => { if (confirm(`Excluir ${produto.nome} do cardápio? Os pedidos já feitos não mudam.`)) { void excluirProduto(produto.id); aoFechar() } }}>Excluir</button>
          )}
        </div>
      </form>
    </Modal>
  )
}

export function PainelCardapio() {
  const produtos = useLoja((s) => s.produtos)
  const [aberto, setAberto] = useState<Produto | 'novo' | null>(null)
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Cardápio</h1>
          <p className="mt-1 text-tinta-suave">O preço é salvo ao sair do campo e já vale para os próximos pedidos.</p>
        </div>
        <button className="botao botao-primario" onClick={() => setAberto('novo')}><Plus size={18} />Novo produto</button>
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        {CATEGORIAS.map((c) => (
          <section key={c.id} className="rounded-2xl bg-white p-5">
            <h2 className="text-lg font-bold">{c.nome}</h2>
            <ul>{produtos.filter((p) => p.categoria === c.id).map((p) => <Linha key={p.id} p={p} aoEditar={() => setAberto(p)} />)}</ul>
          </section>
        ))}
      </div>
      <SecaoGrupos />
      {aberto && <FormularioProduto produto={aberto === 'novo' ? undefined : aberto} aoFechar={() => setAberto(null)} />}
    </>
  )
}
