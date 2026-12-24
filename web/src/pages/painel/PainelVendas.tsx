import { useEffect, useState } from 'react'
import { reais } from '@comum/dinheiro.ts'
import { hojeISO } from '@comum/precos.ts'
import { NOME_FORMA } from '@comum/salao.ts'
import type { Vendas } from '@comum/tipos.ts'
import { Aviso } from '../../components/Campo'
import { lerVendas } from '../../store/salao'

const CANAL = { delivery: 'Site (entrega e retirada)', mesa: 'Mesas', balcao: 'Balcão' }
const diasAtras = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return hojeISO(d) }
const PERIODOS = [{ nome: 'Hoje', dias: 0 }, { nome: '7 dias', dias: 6 }, { nome: '30 dias', dias: 29 }]

/** Lista com barra proporcional ao maior valor; o número fica sempre escrito. */
function Barras({ linhas }: { linhas: { nome: string; valor: number; detalhe?: string }[] }) {
  const maior = Math.max(1, ...linhas.map((l) => l.valor))
  return (
    <ul className="grid gap-3">
      {linhas.map((l) => (
        <li key={l.nome}>
          <p className="flex justify-between gap-3"><span className="min-w-0 break-words">{l.nome}{l.detalhe && <span className="text-tinta-suave">, {l.detalhe}</span>}</span><span className="font-semibold tabular-nums">{reais(l.valor)}</span></p>
          <div className="mt-1 h-2 rounded-full bg-fundo"><div className="h-full rounded-full bg-tomate" style={{ width: `${(l.valor / maior) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}

export function PainelVendas() {
  const [de, setDe] = useState(() => hojeISO())
  const [ate, setAte] = useState(() => hojeISO())
  const [vendas, setVendas] = useState<Vendas | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let atual = true
    if (!de || !ate) return
    void lerVendas(de, ate).then((r) => {
      if (!atual) return
      setErro(r.ok ? null : r.erro)
      if (r.ok) setVendas(r.valor)
    })
    return () => { atual = false }
  }, [de, ate])

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Vendas</h1>
      <div className="mb-6 flex flex-wrap items-end gap-3">
        {PERIODOS.map((p) => {
          const ativo = ate === hojeISO() && de === diasAtras(p.dias)
          return <button key={p.nome} aria-pressed={ativo} onClick={() => { setDe(diasAtras(p.dias)); setAte(hojeISO()) }} className={`botao ${ativo ? 'botao-escuro' : 'botao-contorno bg-white'}`}>{p.nome}</button>
        })}
        <div className="grid w-full grid-cols-2 gap-3 sm:w-auto">
        <label className="min-w-0 text-sm font-semibold">De<input type="date" className="campo mt-1 px-2 font-normal sm:px-3.5" value={de} max={ate} onChange={(e) => setDe(e.target.value)} /></label>
        <label className="min-w-0 text-sm font-semibold">Até<input type="date" className="campo mt-1 px-2 font-normal sm:px-3.5" value={ate} min={de} onChange={(e) => setAte(e.target.value)} /></label>
        </div>
      </div>
      {erro && <Aviso>{erro}</Aviso>}
      {!erro && vendas && (vendas.quantidade === 0
        ? <p className="text-tinta-suave">Nenhuma venda fechada nesse período. Contam os pedidos do site já entregues e as contas pagas no local.</p>
        : (
          <>
            <p className="mb-6 text-lg tabular-nums"><b className="mr-2 text-4xl">{reais(vendas.total)}</b>em {vendas.quantidade} {vendas.quantidade === 1 ? 'venda' : 'vendas'}, média de {reais(Math.round(vendas.total / vendas.quantidade))}</p>
            <div className="grid items-start gap-5 lg:grid-cols-2">
              <section className="rounded-2xl bg-white p-5"><h2 className="mb-3 text-lg font-bold">Onde vendeu</h2>
                <Barras linhas={vendas.canais.map((c) => ({ nome: CANAL[c.canal], valor: c.total, detalhe: `${c.quantidade} ${c.quantidade === 1 ? 'venda' : 'vendas'}` }))} /></section>
              <section className="rounded-2xl bg-white p-5"><h2 className="mb-3 text-lg font-bold">Como pagaram</h2>
                <Barras linhas={(Object.keys(NOME_FORMA) as (keyof typeof NOME_FORMA)[]).map((f) => ({ nome: NOME_FORMA[f], valor: vendas.formas[f] }))} /></section>
              <section className="rounded-2xl bg-white p-5"><h2 className="mb-1 text-lg font-bold">Mais vendidos</h2><p className="mb-3 text-sm text-tinta-suave">Valor dos itens, sem descontos nem taxas.</p>
                <Barras linhas={vendas.produtos.map((p) => ({ nome: p.nome, valor: p.total, detalhe: `${p.quantidade} un.` }))} /></section>
              {vendas.dias.length > 1 && <section className="rounded-2xl bg-white p-5"><h2 className="mb-3 text-lg font-bold">Por dia</h2>
                <Barras linhas={vendas.dias.map((d) => ({ nome: d.dia.split('-').reverse().slice(0, 2).join('/'), valor: d.total }))} /></section>}
            </div>
          </>
        ))}
    </>
  )
}
