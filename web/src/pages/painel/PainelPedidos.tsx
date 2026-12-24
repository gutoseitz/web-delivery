import { Printer } from 'lucide-react'
import { useEffect, useState } from 'react'
import { OpcaoAutomatica } from '../../components/ImpressaoAutomatica'
import { ListaItens } from '../../components/ListaItens'
import { reais } from '@comum/dinheiro.ts'
import { hojeISO } from '@comum/precos.ts'
import { acaoStatus, dataHora, hora, nomeStatus } from '@comum/status.ts'
import { textoEndereco, textoPagamento } from '../../lib/textos'
import { imprimir } from '../../store/impressao'
import { useLoja } from '../../store/loja'
import type { Pedido, StatusPedido } from '@comum/tipos.ts'

const COLUNAS: { status: StatusPedido; nome: string; vazio: string; cor: string }[] = [
  { status: 'recebido', nome: 'Novos', vazio: 'Pedidos novos aparecem aqui na hora.', cor: 'bg-tomate text-white' },
  { status: 'producao', nome: 'Em produção', vazio: 'Nada sendo preparado agora.', cor: 'bg-preparo text-white' },
  { status: 'saiu', nome: 'Saiu ou pronto', vazio: 'Nada saindo agora.', cor: 'bg-alface text-white' },
]

const criadoEm = (p: Pedido) => p.historico[0].em

function Cartao({ p, agora }: { p: Pedido; agora: number }) {
  const { avancarPedido, cancelarPedido, equipe } = useLoja()
  const local = p.entrega === 'local'
  const garcom = equipe?.papel === 'garcom'
  const minutos = Math.max(0, Math.floor((agora - Date.parse(criadoEm(p))) / 60_000))
  return (
    <li className="rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgb(43_16_34/0.12)]">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-xl font-bold tabular-nums">{p.numero}</h3>
        <span className="ml-auto text-sm text-tinta-suave tabular-nums">{hora(criadoEm(p))}, há {minutos} min</span>
        <button className="-my-2 -mr-2 grid size-11 shrink-0 place-items-center self-center rounded-full hover:bg-fundo" aria-label={`Imprimir comanda do pedido ${p.numero}`} onClick={() => imprimir({ tipo: 'cozinha', pedido: p })}><Printer size={19} /></button>
      </div>
      <p className={`mb-3 break-words ${local ? 'text-lg font-semibold' : ''}`}>{p.clienteNome}{p.clienteTelefone && <>, <span className="whitespace-nowrap">{p.clienteTelefone}</span></>}</p>
      <ListaItens itens={p.itens} precos={false} />
      {!local && <div className="mt-3 border-t border-linha pt-3 text-sm break-words">
        <p><b>{p.entrega === 'entrega' ? 'Entrega' : 'Retirada'}</b>{p.endereco && ` em ${textoEndereco(p.endereco)}`}</p>
        <p><b className="tabular-nums">{reais(p.total)}</b> em {textoPagamento(p)}{p.cupom && `, cupom ${p.cupom}`}</p>
      </div>}
      {(!garcom || p.status === 'saiu') && <div className="mt-4 flex flex-wrap gap-2">
        <button className="botao botao-escuro flex-1 px-3" onClick={() => void avancarPedido(p.id, p.status)}>{acaoStatus(p.status, p.entrega)}</button>
        {!garcom && <button className="botao px-3 text-tomate hover:bg-tomate-claro" aria-label={`Cancelar pedido ${p.numero}`}
          onClick={() => { if (confirm(`Cancelar o pedido ${p.numero} de ${p.clienteNome}?`)) void cancelarPedido(p.id) }}>Cancelar</button>}
      </div>}
    </li>
  )
}

export function PainelPedidos() {
  const pedidos = useLoja((s) => s.pedidos)
  const garcom = useLoja((s) => s.equipe?.papel === 'garcom')
  const [agora, setAgora] = useState(Date.now)
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [])

  const hoje = pedidos.filter((p) => p.status !== 'cancelado' && hojeISO(new Date(criadoEm(p))) === hojeISO())
  const vendido = hoje.reduce((s, p) => s + p.total, 0)
  const encerrados = pedidos.filter((p) => p.status === 'concluido' || p.status === 'cancelado')

  return (
    <>
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className="text-2xl font-bold">Pedidos</h1>
        {!garcom && <p className="tabular-nums">Hoje: <b>{hoje.length}</b> {hoje.length === 1 ? 'pedido' : 'pedidos'}, <b>{reais(vendido)}</b></p>}
      </div>
      {!garcom && <OpcaoAutomatica />}
      <div className="grid items-start gap-5 lg:grid-cols-3">
        {COLUNAS.map((c) => {
          // Mais antigo primeiro: é o próximo a sair.
          const lista = pedidos.filter((p) => p.status === c.status).reverse()
          return (
            <section key={c.status} aria-label={c.nome} className="min-w-0">
              <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">{c.nome}<span className={`grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-sm tabular-nums ${lista.length ? c.cor : 'bg-linha'}`}>{lista.length}</span></h2>
              {lista.length
                ? <ul className="grid gap-3">{lista.map((p) => <Cartao key={p.id} p={p} agora={agora} />)}</ul>
                : <p className="rounded-2xl border-2 border-dashed border-linha p-5 text-tinta-suave">{c.vazio}</p>}
            </section>
          )
        })}
      </div>
      {encerrados.length > 0 && (
        <details className="mt-9">
          <summary className="py-2 text-lg font-bold">Encerrados ({encerrados.length})</summary>
          <ul className="mt-2 rounded-2xl bg-white px-4">
            {encerrados.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-x-4 border-b border-linha py-3 last:border-0">
                <span><b className="tabular-nums">{p.numero}</b> {p.clienteNome}, {dataHora(criadoEm(p))}</span>
                <span className="tabular-nums"><span className={p.status === 'cancelado' ? 'font-semibold text-tomate' : 'text-tinta-suave'}>{nomeStatus(p.status, p.entrega)}</span> {reais(p.total)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}
