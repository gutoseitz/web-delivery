import { BadgePercent } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { lerReais, reais } from '@comum/dinheiro.ts'
import { calcularConta, NOME_FORMA } from '@comum/salao.ts'
import type { Comanda, FormaPagamento } from '@comum/tipos.ts'
import { useLoja } from '../store/loja'
import { ajustarComanda, pagarComanda } from '../store/salao'
import { Aviso } from './Campo'

const texto = (centavos: number) => (centavos / 100).toFixed(2).replace('.', ',')
const FORMAS = Object.keys(NOME_FORMA) as FormaPagamento[]

/** Desconto em % ou em reais. Só vale depois de aplicar, para nunca cobrar um valor diferente do que está na tela. */
function Desconto({ conta, aoAplicar, aoQuitar }: { conta: Comanda; aoAplicar: () => void; aoQuitar: (aviso: string) => void }) {
  const [aberto, setAberto] = useState(false)
  const [tipo, setTipo] = useState<'percentual' | 'reais'>('percentual')
  const [digitado, setDigitado] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const lido = tipo === 'reais' ? lerReais(digitado) : /^\d{1,3}$/.test(digitado.trim()) ? Number(digitado) : null
  const valido = lido !== null && lido > 0 && (tipo === 'reais' || lido <= 100)
  const ajuste = tipo === 'reais' ? { desconto: lido ?? 0 } : { descontoPercentual: lido ?? 0 }
  const previa = valido ? calcularConta({ ...conta, desconto: 0, descontoPercentual: 0, ...ajuste }) : null

  async function salvar(novo: { desconto?: number; descontoPercentual?: number }, zera = false) {
    if (zera && !confirm(`Esse desconto zera a conta. Fechar ${conta.nome} como cortesia?`)) return
    setEnviando(true)
    const r = await ajustarComanda(conta.id, novo)
    setEnviando(false)
    if (!r.ok) return setErro(r.erro)
    setErro(null)
    setAberto(false)
    setDigitado('')
    aoAplicar()
    if (zera) aoQuitar(`${conta.nome}: conta fechada como cortesia.`)
  }
  function aplicar() {
    if (!previa) return setErro(tipo === 'reais' ? 'Escreva o desconto assim: 5,00.' : 'O percentual vai de 1 a 100, sem casas decimais.')
    void salvar(ajuste, previa.restante === 0)
  }

  if (!aberto) {
    return conta.desconto > 0 ? (
      <p className="flex flex-wrap items-center justify-between gap-x-3">
        <span>Desconto de <b className="tabular-nums">{reais(conta.desconto)}</b>{conta.descontoPercentual > 0 && ` (${conta.descontoPercentual}%)`}</span>
        <span className="flex gap-1">
          <button type="button" className="min-h-11 px-2 font-semibold underline underline-offset-4" onClick={() => setAberto(true)}>Mudar</button>
          <button type="button" className="min-h-11 px-2 font-semibold text-tomate underline underline-offset-4" disabled={enviando} onClick={() => void salvar({ desconto: 0 })}>Tirar</button>
        </span>
        {erro && <span role="alert" className="w-full text-sm font-medium text-tomate">{erro}</span>}
      </p>
    ) : <button type="button" className="botao botao-contorno w-full" onClick={() => setAberto(true)}><BadgePercent size={18} />Dar desconto</button>
  }
  return (
    <fieldset className="grid gap-3 rounded-xl bg-fundo p-4">
      <legend className="sr-only">Desconto</legend>
      <div className="flex gap-2">
        {([['percentual', 'Em %'], ['reais', 'Em R$']] as const).map(([t, nome]) => (
          <button key={t} type="button" aria-pressed={tipo === t} onClick={() => { setTipo(t); setDigitado(''); setErro(null) }}
            className={`min-h-11 flex-1 rounded-xl border-2 bg-white font-semibold ${tipo === t ? 'border-tomate' : 'border-linha'}`}>{nome}</button>
        ))}
      </div>
      {tipo === 'percentual' && (
        <div className="flex gap-2">
          {[5, 10, 15, 20].map((p) => <button key={p} type="button" className="min-h-11 flex-1 rounded-xl border-2 border-linha bg-white font-semibold tabular-nums hover:border-tinta" onClick={() => setDigitado(String(p))}>{p}%</button>)}
        </div>
      )}
      <label><span className="mb-1 block text-sm font-semibold">{tipo === 'percentual' ? 'Desconto (%)' : 'Desconto (R$)'}</span>
        <input autoFocus className="campo tabular-nums" inputMode={tipo === 'percentual' ? 'numeric' : 'decimal'} value={digitado} onChange={(e) => setDigitado(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); aplicar() } }} />
      </label>
      {previa && <p role="status" className="tabular-nums">Desconto de {reais(previa.desconto)}. O total passa para <b>{reais(previa.total)}</b>.</p>}
      {erro && <Aviso>{erro}</Aviso>}
      <div className="flex gap-2">
        <button type="button" className="botao botao-escuro flex-1" disabled={enviando} onClick={aplicar}>Aplicar</button>
        <button type="button" className="botao" onClick={() => { setAberto(false); setErro(null) }}>Voltar</button>
      </div>
    </fieldset>
  )
}

/** Desconto, taxa e pagamento da conta. Aceita várias formas, até zerar o que falta. */
export function Recebimento({ conta, caixaAberto, aoQuitar }: { conta: Comanda; caixaAberto: boolean; aoQuitar: (aviso: string) => void }) {
  const taxaServico = useLoja((s) => s.loja.taxaServico)
  const [forma, setForma] = useState<FormaPagamento>('pix')
  const [pessoas, setPessoas] = useState(1)
  const [valor, setValor] = useState<string | null>(null)
  const [recebido, setRecebido] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  // Sem valor digitado, sugere o que falta dividido pelas pessoas; o último paga os centavos que sobrarem.
  const sugerido = Math.min(conta.restante, Math.ceil(conta.restante / pessoas))
  const cobrar = valor === null ? sugerido : lerReais(valor)
  const entregue = recebido.trim() ? lerReais(recebido) : null
  const troco = forma === 'dinheiro' && entregue !== null && cobrar !== null ? entregue - cobrar : null

  async function mudarTaxa(taxaPercentual: number) {
    const r = await ajustarComanda(conta.id, { taxaPercentual })
    setErro(r.ok ? null : r.erro)
    setValor(null)
  }
  async function receber(e: FormEvent) {
    e.preventDefault()
    if (!cobrar) return setErro('Escreva o valor assim: 25,00.')
    if (recebido.trim() && forma === 'dinheiro' && (troco === null || troco < 0)) return setErro('O dinheiro recebido é menor que o valor cobrado.')
    setEnviando(true)
    const r = await pagarComanda(conta.id, forma, cobrar)
    setEnviando(false)
    if (!r.ok) return setErro(r.erro)
    setErro(null)
    setValor(null)
    setRecebido('')
    if (pessoas > 1) setPessoas(pessoas - 1)
    if (cobrar === conta.restante) aoQuitar(`${conta.nome}: conta paga${troco ? `, troco de ${reais(troco)}` : ''}.`)
  }

  if (!caixaAberto) return <p className="rounded-xl bg-tomate-claro px-4 py-3">Para receber, primeiro <Link to="/painel/caixa" className="font-semibold underline underline-offset-4">abra o caixa</Link>.</p>
  return (
    <form onSubmit={receber} className="grid gap-4">
      <div className="grid gap-1">
        <Desconto conta={conta} aoAplicar={() => { setValor(null); setErro(null) }} aoQuitar={aoQuitar} />
        <label className="flex min-h-11 cursor-pointer items-center gap-2">
          <input type="checkbox" className="size-5 accent-tomate" checked={conta.taxaPercentual > 0} disabled={taxaServico === 0 && conta.taxaPercentual === 0}
            onChange={(e) => void mudarTaxa(e.target.checked ? taxaServico : 0)} />Taxa de serviço de {conta.taxaPercentual || taxaServico}%
        </label>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">Forma de pagamento</legend>
        <div className="flex gap-2">
          {FORMAS.map((f) => (
            <label key={f} className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-xl border-2 border-linha px-2 font-semibold has-checked:border-tomate has-checked:bg-tomate-claro/60 has-focus-visible:outline-3 has-focus-visible:outline-tinta">
              <input type="radio" name="forma" className="sr-only" checked={forma === f} onChange={() => setForma(f)} />{NOME_FORMA[f]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <label><span className="mb-1 block text-sm font-semibold">Dividir por</span>
          <input className="campo tabular-nums" type="number" min={1} max={50} value={pessoas} onChange={(e) => { setPessoas(Math.min(50, Math.max(1, Math.trunc(Number(e.target.value)) || 1))); setValor(null) }} />
        </label>
        <label><span className="mb-1 block text-sm font-semibold">Cobrar agora (R$)</span>
          <input className="campo tabular-nums" inputMode="decimal" value={valor ?? texto(sugerido)} onChange={(e) => setValor(e.target.value)} />
        </label>
        {forma === 'dinheiro' && (
          <>
            <label><span className="mb-1 block text-sm font-semibold">Recebido (opcional)</span>
              <input className="campo tabular-nums" inputMode="decimal" value={recebido} onChange={(e) => setRecebido(e.target.value)} />
            </label>
            <p className="self-end pb-2 text-lg" role="status">{troco !== null && troco >= 0 && <>Troco <b className="tabular-nums">{reais(troco)}</b></>}</p>
          </>
        )}
      </div>
      {erro && <Aviso>{erro}</Aviso>}
      <button className="botao botao-primario" disabled={enviando || !cobrar}>Receber <span className="tabular-nums">{cobrar ? reais(cobrar) : ''}</span></button>
    </form>
  )
}
