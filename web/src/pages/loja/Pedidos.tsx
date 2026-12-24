import { Check } from 'lucide-react'
import { Link, Navigate, useParams } from 'react-router'
import { ListaItens } from '../../components/ListaItens'
import { ResumoValores } from '../../components/ResumoValores'
import { reais } from '../../lib/dinheiro'
import { dataHora, ETAPAS, hora, nomeStatus } from '../../lib/status'
import { textoEndereco, textoPagamento } from '../../lib/textos'
import { useLoja } from '../../store/loja'

export function MeusPedidos() {
  const { pedidos, clienteId } = useLoja()
  if (!clienteId) return <Navigate to="/entrar" replace />
  const meus = pedidos.filter((p) => p.clienteId === clienteId)
  return (
    <div className="mx-auto max-w-2xl px-4 pt-10 sm:px-6">
      <h1 className="font-display text-4xl">Meus pedidos</h1>
      {meus.length === 0 ? (
        <div className="mt-6">
          <p className="mb-5 text-tinta-suave">Você ainda não fez nenhum pedido.</p>
          <Link to="/" className="botao botao-primario">Ver cardápio</Link>
        </div>
      ) : (
        <ul className="mt-5">
          {meus.map((p) => (
            <li key={p.id} className="border-b border-linha">
              <Link to={`/pedidos/${p.id}`} className="flex items-center justify-between gap-4 py-4 hover:bg-fundo">
                <span className="min-w-0">
                  <span className="block font-bold">Pedido {p.numero}</span>
                  <span className="block truncate text-tinta-suave">{p.itens.map((i) => `${i.quantidade}× ${i.nome}`).join(', ')}</span>
                  <span className="block text-sm text-tinta-suave">{dataHora(p.historico[0].em)}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className={`block font-semibold ${p.status === 'cancelado' ? 'text-tomate' : ''}`}>{nomeStatus(p.status, p.entrega)}</span>
                  <span className="tabular-nums">{reais(p.total)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function AcompanharPedido() {
  const { id } = useParams()
  const { loja, pedidos, clienteId, cancelarPedido } = useLoja()
  if (!clienteId) return <Navigate to="/entrar" replace />
  const p = pedidos.find((x) => x.id === id && x.clienteId === clienteId)
  if (!p) {
    return (
      <div className="mx-auto max-w-md px-4 pt-20 text-center">
        <h1 className="font-display text-3xl">Pedido não encontrado</h1>
        <Link to="/pedidos" className="botao botao-escuro mt-6">Meus pedidos</Link>
      </div>
    )
  }
  const cancelado = p.status === 'cancelado'
  const atual = ETAPAS.indexOf(p.status)
  const titulo = { recebido: 'Recebemos seu pedido', producao: 'Seu pedido está em produção', saiu: p.entrega === 'entrega' ? 'Saiu para entrega' : 'Pode vir buscar', concluido: 'Bom apetite!', cancelado: 'Pedido cancelado' }[p.status]

  return (
    <>
      <section className={cancelado ? 'bg-tomate-claro' : 'bg-tinta text-white'}>
        <div className="mx-auto max-w-3xl px-4 py-9 sm:px-6" aria-live="polite">
          <p className="font-semibold">Pedido {p.numero}</p>
          <h1 className="font-display text-4xl sm:text-5xl">{titulo}</h1>
          {(p.status === 'recebido' || p.status === 'producao') && (
            <p className="mt-2 text-lg">Previsão de {p.entrega === 'entrega' ? loja.tempoEntrega : loja.tempoRetirada} a partir das {hora(p.historico[0].em)}.</p>
          )}
        </div>
      </section>
      <div className="mx-auto grid max-w-3xl gap-10 px-4 pt-9 sm:px-6 md:grid-cols-[1fr_1.2fr]">
        <div>
          {!cancelado && (
            <ol>
              {ETAPAS.map((etapa, i) => {
                const feito = i <= atual
                const registro = p.historico.find((h) => h.status === etapa)
                return (
                  <li key={etapa} aria-current={i === atual ? 'step' : undefined} className="relative flex gap-3 pb-7 last:pb-0">
                    {i < ETAPAS.length - 1 && <span className={`absolute top-7 bottom-0 left-3.25 w-0.5 ${i < atual ? 'bg-alface' : 'bg-linha'}`} />}
                    <span className={`grid size-7 shrink-0 place-items-center rounded-full ${feito ? 'bg-alface text-white' : 'border-2 border-linha'}`}>{feito && <Check size={16} strokeWidth={3} />}</span>
                    <span className={`pt-0.5 ${i === atual ? 'font-bold' : feito ? '' : 'text-tinta-suave'}`}>{nomeStatus(etapa, p.entrega)}{registro && <span className="ml-2 font-normal text-tinta-suave tabular-nums">{hora(registro.em)}</span>}</span>
                  </li>
                )
              })}
            </ol>
          )}
          {p.status === 'recebido' && (
            <button className="botao botao-contorno mt-7" onClick={() => { if (confirm(`Cancelar o pedido ${p.numero}?`)) cancelarPedido(p.id, 'cliente') }}>Cancelar pedido</button>
          )}
          {cancelado && <Link to="/" className="botao botao-primario">Fazer outro pedido</Link>}
        </div>
        <div className="grid content-start gap-5">
          <ListaItens itens={p.itens} />
          <ResumoValores {...p} />
          <p><b className="block">{p.entrega === 'entrega' ? 'Entregar em' : 'Retirada'}</b>{p.endereco ? textoEndereco(p.endereco) : 'Retirar na loja'}</p>
          <p><b className="block">Pagamento</b>{textoPagamento(p)}</p>
        </div>
      </div>
    </>
  )
}
