import { History, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { reais } from '@comum/dinheiro.ts'
import { hora } from '@comum/status.ts'
import type { Comanda } from '@comum/tipos.ts'
import { Aviso, Campo } from '../../components/Campo'
import { useLoja } from '../../store/loja'
import { criarMesa, excluirMesa, useSalao } from '../../store/salao'

const prontos = (c: Comanda) => c.pedidos.filter((p) => p.status === 'saiu').length

function Situacao({ c }: { c: Comanda }) {
  const n = prontos(c)
  return (
    <>
      <span className="block text-xl font-bold tabular-nums">{reais(c.restante)}</span>
      <span className="block text-sm">{c.pago > 0 ? `Já pago ${reais(c.pago)}` : `Desde ${hora(c.abertaEm)}`}</span>
      {n > 0 && <span className="mt-1 inline-block rounded-full bg-alface px-2.5 py-0.5 text-sm font-semibold text-white">{n === 1 ? 'Pedido pronto' : `${n} pedidos prontos`}</span>}
    </>
  )
}

export function PainelSalao() {
  const { salao, lerSalao } = useSalao()
  const papel = useLoja((s) => s.equipe?.papel)
  const [editando, setEditando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  useEffect(() => { void lerSalao() }, [lerSalao])
  if (!salao) return <p role="status">Abrindo o salão...</p>

  const balcao = salao.comandas.filter((c) => !c.mesaId)
  const ocupadas = salao.mesas.filter((m) => salao.comandas.some((c) => c.mesaId === m.id)).length

  async function nova(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const nome = String(new FormData(form).get('nome') ?? '').trim()
    if (!nome) return
    const r = await criarMesa(nome)
    setErro(r.ok ? null : r.erro)
    if (r.ok) form.reset()
  }

  return (
    <>
      {papel !== 'garcom' && !salao.caixaAberto && (
        <p className="mb-5 rounded-2xl bg-tomate-claro px-4 py-3">O caixa está fechado. Dá para lançar pedidos, mas para receber é preciso <Link to="/painel/caixa" className="font-semibold underline underline-offset-4">abrir o caixa</Link>.</p>
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Mesas <span className="text-base font-normal text-tinta-suave">{ocupadas} de {salao.mesas.length} ocupadas</span></h1>
        <div className="flex flex-wrap gap-2">
          {papel !== 'garcom' && <Link to="/painel/salao/historico" className="botao botao-contorno"><History size={18} />Histórico</Link>}
          {papel === 'dono' && <button className="botao botao-contorno" onClick={() => { setEditando(!editando); setErro(null) }}>{editando ? 'Pronto' : 'Editar mesas'}</button>}
        </div>
      </div>
      {editando && (
        <form onSubmit={nova} className="mb-5 grid gap-3 rounded-2xl bg-white p-4 sm:max-w-md">
          <div className="flex items-end gap-3">
            <Campo rotulo="Nome da mesa nova" name="nome" required maxLength={30} className="flex-1" />
            <button className="botao botao-escuro">Criar</button>
          </div>
          {erro && <Aviso>{erro}</Aviso>}
        </form>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {salao.mesas.map((m) => {
          const c = salao.comandas.find((x) => x.mesaId === m.id)
          return (
            <li key={m.id} className="relative">
              <Link to={c ? `/painel/salao/conta/${c.id}` : `/painel/salao/mesa/${m.id}`}
                className={`block h-full min-h-32 rounded-2xl border-2 p-4 break-words ${c ? 'border-tinta bg-white' : 'border-dashed border-linha text-tinta-suave hover:border-tinta'}`}>
                <span className="mb-1 block font-semibold">{m.nome}</span>
                {c ? <Situacao c={c} /> : 'Livre'}
              </Link>
              {editando && !c && (
                <button aria-label={`Excluir ${m.nome}`} className="absolute right-1 bottom-1 grid size-11 place-items-center rounded-full text-tomate hover:bg-tomate-claro"
                  onClick={async () => { if (confirm(`Excluir ${m.nome}?`)) { const r = await excluirMesa(m.id); setErro(r.ok ? null : r.erro) } }}><Trash2 size={18} /></button>
              )}
            </li>
          )
        })}
      </ul>

      <div className="mt-9 mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">Balcão</h2>
        <Link to="/painel/salao/balcao" className="botao botao-primario"><Plus size={18} />Nova venda</Link>
      </div>
      {balcao.length === 0
        ? <p className="text-tinta-suave">Nenhuma venda em aberto.</p>
        : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {balcao.map((c) => (
              <li key={c.id}><Link to={`/painel/salao/conta/${c.id}`} className="block h-full rounded-2xl border-2 border-tinta bg-white p-4 break-words"><span className="mb-1 block font-semibold">{c.nome}</span><Situacao c={c} /></Link></li>
            ))}
          </ul>
        )}
    </>
  )
}
