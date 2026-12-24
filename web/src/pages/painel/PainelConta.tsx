import { ArrowLeft, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { CATEGORIAS } from '@comum/cardapio.ts'
import { reais } from '@comum/dinheiro.ts'
import { calcularSubtotal, precoUnitario } from '@comum/precos.ts'
import { NOME_FORMA } from '@comum/salao.ts'
import { hora, nomeStatus } from '@comum/status.ts'
import type { Comanda, Destino, ItemCarrinho, Produto } from '@comum/tipos.ts'
import { Aviso } from '../../components/Campo'
import { Foto } from '../../components/Foto'
import { ProdutoModal } from '../../components/ProdutoModal'
import { Quantidade } from '../../components/Quantidade'
import { Recebimento } from '../../components/Recebimento'
import { detalhesItem } from '../../lib/textos'
import { mesmoItem } from '../../store/carrinho'
import { useLoja } from '../../store/loja'
import { cancelarItem, lancar, moverComanda, useSalao } from '../../store/salao'

const semAcento = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const temOpcoes = (p: Produto) => p.figura === 'burger' || !!p.grupos?.length

function Cardapio({ aoEscolher }: { aoEscolher: (p: Produto) => void }) {
  const produtos = useLoja((s) => s.produtos)
  const [busca, setBusca] = useState('')
  const achados = produtos.filter((p) => semAcento(p.nome).includes(semAcento(busca.trim())))
  return (
    <section aria-label="Cardápio">
      <label className="relative block">
        <Search size={18} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-tinta-suave" />
        <input type="search" aria-label="Buscar produto" placeholder="Buscar produto" className="campo pl-10" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </label>
      {achados.length === 0 && <p className="mt-4 text-tinta-suave">Nenhum produto com esse nome.</p>}
      {CATEGORIAS.map((c) => {
        const lista = achados.filter((p) => p.categoria === c.id)
        return lista.length > 0 && (
          <div key={c.id} className="mt-5">
            <h2 className="mb-2 font-bold">{c.nome}</h2>
            <ul className="grid gap-2 sm:max-md:grid-cols-2 lg:grid-cols-2">
              {lista.map((p) => (
                <li key={p.id}>
                  <button disabled={!p.disponivel} onClick={() => aoEscolher(p)} className="flex w-full items-center gap-3 rounded-2xl bg-white p-2 text-left enabled:hover:bg-tomate-claro/60 disabled:opacity-50">
                    <Foto produto={p} largura={56} className="size-14 shrink-0 rounded-xl" />
                    <span className="min-w-0"><span className="block font-semibold break-words">{p.nome}</span><span className="tabular-nums">{p.disponivel ? reais(p.preco) : 'Esgotado'}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </section>
  )
}

function Consumo({ conta, podeCancelar }: { conta: Comanda; podeCancelar: boolean }) {
  const [erro, setErro] = useState<string | null>(null)
  return (
    <>
      <ul className="grid gap-4">
        {conta.pedidos.map((p) => (
          <li key={p.id}>
            <p className="mb-1 flex justify-between text-sm text-tinta-suave"><span>Pedido {p.numero}, {hora(p.historico[0].em)}</span><span className={p.status === 'saiu' ? 'font-semibold text-alface' : ''}>{nomeStatus(p.status, p.entrega)}</span></p>
            <ul className="grid gap-1.5">
              {p.itens.map((i, n) => {
                const fora = i.cancelado || p.status === 'cancelado'
                const detalhes = [...(i.escolhas ?? []).map((e) => e.opcoes.join(', ')), ...i.sem.map((s) => `sem ${s.toLowerCase()}`), ...i.com.map((c) => `mais ${c.toLowerCase()}`), i.observacao].filter(Boolean).join(', ')
                return (
                  <li key={n} className={`flex gap-3 ${fora ? 'line-through opacity-60' : ''}`}>
                    <span className="min-w-0 flex-1 break-words"><b>{i.quantidade}× {i.nome}</b>{detalhes && <span className="block text-sm text-tinta-suave">{detalhes}</span>}</span>
                    <span className="tabular-nums">{reais(i.precoUnitario * i.quantidade)}</span>
                    {podeCancelar && !fora && (
                      <button aria-label={`Cancelar ${i.nome}`} className="-my-2.5 min-h-11 self-start px-1 text-sm font-semibold text-tomate underline underline-offset-4"
                        onClick={async () => { if (confirm(`Tirar ${i.quantidade}× ${i.nome} da conta?`)) { const r = await cancelarItem(p.id, n); setErro(r.ok ? null : r.erro) } }}>Tirar</button>
                    )}
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ul>
      {erro && <div className="mt-3"><Aviso>{erro}</Aviso></div>}
      <dl className="mt-4 grid grid-cols-[1fr_auto] gap-y-1 border-t-2 border-linha pt-3 tabular-nums">
        <dt>Consumo</dt><dd className="text-right">{reais(conta.subtotal)}</dd>
        {conta.desconto > 0 && <><dt>Desconto</dt><dd className="text-right">−{reais(conta.desconto)}</dd></>}
        {conta.taxa > 0 && <><dt>Taxa de serviço ({conta.taxaPercentual}%)</dt><dd className="text-right">{reais(conta.taxa)}</dd></>}
        <dt className="font-bold">Total</dt><dd className="text-right font-bold">{reais(conta.total)}</dd>
        {conta.pagamentos.map((m) => <div key={m.id} className="contents text-alface"><dt>Pago em {NOME_FORMA[m.forma]}, {hora(m.em)}</dt><dd className="text-right">−{reais(m.valor)}</dd></div>)}
        <dt className="mt-1 text-xl font-bold">Falta pagar</dt><dd className="mt-1 text-right text-xl font-bold">{reais(conta.restante)}</dd>
      </dl>
    </>
  )
}

export function PainelConta() {
  const { mesaId, comandaId } = useParams()
  const navegar = useNavigate()
  const { salao, lerSalao } = useSalao()
  const { produtos, grupos, equipe } = useLoja()
  const revisao = useRef<HTMLElement>(null)
  const secaoConta = useRef<HTMLElement>(null)
  const [novos, setNovos] = useState<ItemCarrinho[]>([])
  const [aberto, setAberto] = useState<Produto | null>(null)
  const [nomeBalcao, setNomeBalcao] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [quitada, setQuitada] = useState<string | null>(null)
  useEffect(() => { void lerSalao() }, [lerSalao])

  if (!salao) return <p role="status">Abrindo a conta...</p>
  // Uma mesa que outro garçom acabou de abrir já aparece com a conta dele.
  const conta = salao.comandas.find((c) => (comandaId ? c.id === comandaId : mesaId && c.mesaId === mesaId))
  const mesa = salao.mesas.find((m) => m.id === mesaId)
  const recebe = equipe?.papel !== 'garcom'
  const voltar = <Link to="/painel/salao" className="inline-flex min-h-11 items-center gap-2 font-semibold"><ArrowLeft size={18} />Salão</Link>

  if (quitada || (comandaId && !conta) || (mesaId && !mesa && !conta)) {
    return (
      <div className="mx-auto max-w-md pt-10 text-center">
        <h1 className="text-2xl font-bold" role="status">{quitada ?? 'Essa conta já foi fechada.'}</h1>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/painel/salao" className="botao botao-primario">Voltar ao salão</Link>
        </div>
      </div>
    )
  }

  const subtotal = calcularSubtotal(novos, produtos, grupos)
  const adicionar = (item: Omit<ItemCarrinho, 'id'>) => setNovos((ns) => {
    const igual = ns.find((n) => mesmoItem(n, item))
    return igual ? ns.map((n) => (n === igual ? { ...n, quantidade: n.quantidade + item.quantidade } : n)) : [...ns, { id: crypto.randomUUID(), ...item }]
  })
  const escolher = (p: Produto) => temOpcoes(p) ? setAberto(p)
    : adicionar({ produtoId: p.id, quantidade: 1, semIngredientes: [], adicionais: [], escolhas: {}, observacao: '' })

  async function enviar() {
    const destino: Destino = conta ? { comandaId: conta.id } : mesaId ? { mesaId } : { balcao: nomeBalcao.trim() }
    setEnviando(true)
    const r = await lancar(destino, novos, subtotal)
    setEnviando(false)
    if (!r.ok) return setErro(r.erro)
    setErro(null)
    setNovos([])
    navegar(`/painel/salao/conta/${r.valor.comandaId}`, { replace: true })
  }

  const livres = salao.mesas.filter((m) => !salao.comandas.some((c) => c.mesaId === m.id))
  return (
    <>
      {voltar}
      <div className="mt-1 mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold break-words">{conta?.nome ?? mesa?.nome ?? 'Venda no balcão'}</h1>
        {conta && livres.length > 0 && (
          <label className="flex items-center gap-2 text-sm font-semibold">{conta.mesaId ? 'Trocar de mesa' : 'Levar para a mesa'}
            <select className="campo w-auto" value="" onChange={async (e) => { const r = await moverComanda(conta.id, e.target.value); setErro(r.ok ? null : r.erro) }}>
              <option value="" disabled>Escolher</option>{livres.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="grid items-start gap-6 md:grid-cols-[1fr_21rem] lg:grid-cols-[1fr_25rem]">
        <Cardapio aoEscolher={escolher} />
        <div className="grid gap-5 md:sticky md:top-4 md:max-h-[calc(100dvh-2rem)] md:overflow-y-auto md:baixa:static md:baixa:max-h-none">
          {(novos.length > 0 || !conta) && (
            <section ref={revisao} aria-label="Itens a enviar" className="scroll-mt-4 rounded-2xl border-2 border-tomate bg-white p-5">
              <h2 className="text-lg font-bold">Enviar para a cozinha</h2>
              {!conta && !mesaId && (
                <label className="mt-3 block"><span className="mb-1 block text-sm font-semibold">Nome do cliente (opcional)</span>
                  <input className="campo" maxLength={40} value={nomeBalcao} onChange={(e) => setNomeBalcao(e.target.value)} />
                </label>
              )}
              {novos.length === 0 ? <p className="mt-3 text-tinta-suave">Toque nos produtos para montar o pedido.</p> : (
                <ul className="mt-2">
                  {novos.map((item) => {
                    const p = produtos.find((x) => x.id === item.produtoId)
                    if (!p) return null
                    const detalhes = detalhesItem(item, p, grupos)
                    return (
                      <li key={item.id} className="border-b border-linha py-3">
                        <p className="flex justify-between gap-3"><b>{p.nome}</b><span className="tabular-nums">{reais(precoUnitario(p, item, grupos) * item.quantidade)}</span></p>
                        {detalhes && <p className="text-sm break-words text-tinta-suave">{detalhes}</p>}
                        <div className="mt-2"><Quantidade valor={item.quantidade} minimo={0} nome={p.nome}
                          aoMudar={(n) => setNovos((ns) => (n === 0 ? ns.filter((x) => x.id !== item.id) : ns.map((x) => (x.id === item.id ? { ...x, quantidade: n } : x))))} /></div>
                      </li>
                    )
                  })}
                </ul>
              )}
              {erro && <div className="mt-3"><Aviso>{erro}</Aviso></div>}
              <button className="botao botao-primario mt-4 w-full" disabled={novos.length === 0 || enviando} onClick={() => void enviar()}>Enviar <span className="tabular-nums">{reais(subtotal)}</span></button>
            </section>
          )}
          {conta && (
            <section ref={secaoConta} aria-label="Conta" className="scroll-mt-4 rounded-2xl bg-white p-5">
              <h2 className="mb-3 text-lg font-bold">Conta</h2>
              {erro && novos.length === 0 && <div className="mb-3"><Aviso>{erro}</Aviso></div>}
              <Consumo conta={conta} podeCancelar={recebe} />
              {recebe && <div className="mt-5 border-t-2 border-linha pt-5"><Recebimento key={conta.id} conta={conta} caixaAberto={salao.caixaAberto} aoQuitar={setQuitada} /></div>}
            </section>
          )}
        </div>
      </div>
      {/* No celular a conta fica depois do cardápio; a barra leva direto até ela. */}
      {(novos.length > 0 || conta) && (
        <div className="sticky bottom-0 z-10 -mx-4 mt-4 bg-white p-3 shadow-[0_-2px_8px_rgb(43_16_34/0.12)] sm:-mx-6 md:hidden">
          {novos.length > 0 ? <button className="botao botao-escuro w-full" onClick={() => revisao.current?.scrollIntoView()}>
            Revisar {novos.reduce((s, n) => s + n.quantidade, 0)} {novos.length === 1 && novos[0].quantidade === 1 ? 'item' : 'itens'} <span className="tabular-nums">{reais(subtotal)}</span>
          </button> : conta && <button className="botao botao-contorno w-full" onClick={() => secaoConta.current?.scrollIntoView()}>
            Ver conta <span className="tabular-nums">{reais(conta.restante)}</span>
          </button>}
        </div>
      )}
      {aberto && <ProdutoModal produto={aberto} aoFechar={() => setAberto(null)} aoAdicionar={adicionar} />}
    </>
  )
}
