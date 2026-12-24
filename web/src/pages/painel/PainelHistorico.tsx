import { ArrowLeft, ChevronDown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { reais } from '@comum/dinheiro.ts'
import { hojeISO } from '@comum/precos.ts'
import { NOME_FORMA } from '@comum/salao.ts'
import { dataHora, hora } from '@comum/status.ts'
import type { ContaFechada, HistoricoContas } from '@comum/tipos.ts'
import { Aviso } from '../../components/Campo'
import { Consumo } from '../../components/Consumo'
import { Periodo } from '../../components/Periodo'
import { lerHistorico } from '../../store/salao'

const BALCAO = 'balcao'

function permanencia(c: ContaFechada): string {
  const min = Math.max(0, Math.round((Date.parse(c.fechadaEm) - Date.parse(c.abertaEm)) / 60_000))
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`
}

function Linha({ c, comDia }: { c: ContaFechada; comDia: boolean }) {
  const formas = [...new Set(c.pagamentos.map((m) => NOME_FORMA[m.forma]))].join(' e ')
  const quando = comDia ? dataHora : hora
  return (
    <li className="border-b border-linha last:border-0">
      <details className="group">
        <summary className="flex min-h-16 list-none items-center gap-3 py-3 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1 break-words">
            <span className="block text-lg font-semibold">{c.nome}</span>
            <span className="block text-sm text-tinta-suave">Fechada {comDia ? 'em' : 'às'} {quando(c.fechadaEm)}{formas && `, ${formas}`}</span>
          </span>
          <span className={`text-right font-bold tabular-nums ${c.situacao === 'cancelada' ? 'text-tomate' : 'text-lg'}`}>{c.situacao === 'cancelada' ? 'Cancelada' : reais(c.total)}</span>
          <ChevronDown size={20} className="shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        </summary>
        <div className="pb-6">
          <dl className="mb-5 grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-fundo p-4 sm:grid-cols-4">
            <div><dt className="text-sm text-tinta-suave">Abertura</dt><dd className="font-semibold">{quando(c.abertaEm)}</dd></div>
            <div><dt className="text-sm text-tinta-suave">Fechamento</dt><dd className="font-semibold">{quando(c.fechadaEm)}</dd></div>
            <div><dt className="text-sm text-tinta-suave">Permanência</dt><dd className="font-semibold">{permanencia(c)}</dd></div>
            <div className="min-w-0"><dt className="text-sm text-tinta-suave">Aberta por</dt><dd className="font-semibold break-words">{c.abertaPor}</dd></div>
          </dl>
          <Consumo conta={c} encerrada />
        </div>
      </details>
    </li>
  )
}

export function PainelHistorico() {
  const [de, setDe] = useState(() => hojeISO())
  const [ate, setAte] = useState(() => hojeISO())
  const [historico, setHistorico] = useState<HistoricoContas | null>(null)
  const [onde, setOnde] = useState('')
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    let atual = true
    if (!de || !ate) return
    const ler = () => void lerHistorico(de, ate).then((r) => {
      if (!atual) return
      setErro(r.ok ? null : r.erro)
      if (r.ok) setHistorico(r.valor)
    })
    ler()
    // Uma conta fechada agora em outro aparelho entra na lista sozinha.
    window.addEventListener('salao', ler)
    return () => { atual = false; window.removeEventListener('salao', ler) }
  }, [de, ate])

  const contas = historico?.contas ?? []
  const mesas = [...new Set(contas.filter((c) => c.tipo === 'mesa').map((c) => c.nome))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }))
  // Se o período novo não tem a mesa escolhida, volta a mostrar todas.
  const filtro = onde === BALCAO || mesas.includes(onde) ? onde : ''
  const lista = contas.filter((c) => !filtro || (filtro === BALCAO ? c.tipo === 'balcao' : c.tipo === 'mesa' && c.nome === filtro))
  const fechadas = lista.filter((c) => c.situacao === 'fechada')

  return (
    <>
      <Link to="/painel/salao" className="inline-flex min-h-11 items-center gap-2 font-semibold"><ArrowLeft size={18} />Salão</Link>
      <h1 className="mt-1 mb-4 text-2xl font-bold">Histórico de contas</h1>
      <Periodo de={de} ate={ate} aoMudar={(d, a) => { setDe(d); setAte(a) }} />
      {erro ? <Aviso>{erro}</Aviso> : !historico ? <p role="status">Buscando as contas...</p> : contas.length === 0
        ? <p className="text-tinta-suave">Nenhuma conta foi fechada nesse período.</p>
        : (
          <>
            <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <label className="text-sm font-semibold">Mostrar
                <select className="campo mt-1 font-normal" value={filtro} onChange={(e) => setOnde(e.target.value)}>
                  <option value="">Mesas e balcão</option>
                  {mesas.map((m) => <option key={m} value={m}>{m}</option>)}
                  <option value={BALCAO}>Só balcão</option>
                </select>
              </label>
              <p className="tabular-nums"><b className="mr-1.5 text-xl">{reais(fechadas.reduce((s, c) => s + c.total, 0))}</b>em {fechadas.length} {fechadas.length === 1 ? 'conta' : 'contas'}</p>
            </div>
            {historico.incompleto && <p className="mb-4 rounded-2xl bg-tomate-claro px-4 py-3">Esse período tem contas demais. Aqui estão as {contas.length} mais recentes; escolha menos dias para ver as outras.</p>}
            {lista.length === 0 ? <p className="text-tinta-suave">Nenhuma venda de balcão nesse período.</p>
              : <ul className="rounded-2xl bg-white px-4 sm:px-5">{lista.map((c) => <Linha key={c.id} c={c} comDia={de !== ate} />)}</ul>}
          </>
        )}
    </>
  )
}
