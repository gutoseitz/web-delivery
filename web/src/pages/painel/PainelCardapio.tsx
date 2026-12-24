import { useState } from 'react'
import { Foto } from '../../components/Foto'
import { CATEGORIAS } from '../../config/cardapio'
import { lerReais } from '../../lib/dinheiro'
import { useLoja } from '../../store/loja'
import type { Produto } from '../../types'

const editar = (centavos: number) => (centavos / 100).toFixed(2).replace('.', ',')

function Linha({ p }: { p: Produto }) {
  const atualizar = useLoja((s) => s.atualizarProduto)
  const [texto, setTexto] = useState(() => editar(p.preco))
  const [erro, setErro] = useState(false)

  function salvar() {
    const valor = lerReais(texto)
    if (!valor) return setErro(true)
    setErro(false)
    setTexto(editar(valor))
    if (valor !== p.preco) atualizar(p.id, { preco: valor })
  }

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-linha py-3 last:border-0">
      <Foto produto={p} largura={64} className={`size-14 shrink-0 rounded-xl ${p.disponivel ? '' : 'opacity-40 grayscale'}`} />
      <span className="min-w-36 flex-1 font-semibold">{p.nome}</span>
      <div>
        <label className="flex items-center gap-2">R$
          <input className="campo w-24 text-right tabular-nums" inputMode="decimal" aria-label={`Preço de ${p.nome}`} aria-invalid={erro} value={texto}
            onChange={(e) => setTexto(e.target.value)} onBlur={salvar} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
        </label>
        {erro && <p role="alert" className="text-sm font-medium text-tomate">Use o formato 24,90</p>}
      </div>
      <label className="flex min-h-11 w-32 cursor-pointer items-center gap-2">
        <input type="checkbox" className="size-5 accent-alface" checked={p.disponivel} onChange={(e) => atualizar(p.id, { disponivel: e.target.checked })} />
        {p.disponivel ? 'Disponível' : 'Esgotado'}
      </label>
    </li>
  )
}

export function PainelCardapio() {
  const produtos = useLoja((s) => s.produtos)
  return (
    <>
      <h1 className="text-2xl font-bold">Cardápio</h1>
      <p className="mt-1 mb-6 text-tinta-suave">O preço é salvo ao sair do campo e já vale para os próximos pedidos.</p>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        {CATEGORIAS.map((c) => (
          <section key={c.id} className="rounded-2xl bg-white p-5">
            <h2 className="text-lg font-bold">{c.nome}</h2>
            <ul>{produtos.filter((p) => p.categoria === c.id).map((p) => <Linha key={p.id} p={p} />)}</ul>
          </section>
        ))}
      </div>
    </>
  )
}
