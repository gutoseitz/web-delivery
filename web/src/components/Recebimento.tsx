import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { lerReais, reais } from '@comum/dinheiro.ts'
import { NOME_FORMA } from '@comum/salao.ts'
import type { Comanda, FormaPagamento } from '@comum/tipos.ts'
import { useLoja } from '../store/loja'
import { ajustarComanda, pagarComanda } from '../store/salao'
import { Aviso } from './Campo'

const texto = (centavos: number) => (centavos / 100).toFixed(2).replace('.', ',')
const FORMAS = Object.keys(NOME_FORMA) as FormaPagamento[]

/** Desconto, taxa e pagamento da conta. Aceita várias formas, até zerar o que falta. */
export function Recebimento({ conta, caixaAberto, aoQuitar }: { conta: Comanda; caixaAberto: boolean; aoQuitar: (aviso: string) => void }) {
  const taxaServico = useLoja((s) => s.loja.taxaServico)
  const [forma, setForma] = useState<FormaPagamento>('pix')
  const [pessoas, setPessoas] = useState(1)
  const [valor, setValor] = useState<string | null>(null)
  const [recebido, setRecebido] = useState('')
  const [desconto, setDesconto] = useState(() => (conta.desconto ? texto(conta.desconto) : ''))
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  // Sem valor digitado, sugere o que falta dividido pelas pessoas; o último paga os centavos que sobrarem.
  const sugerido = Math.min(conta.restante, Math.ceil(conta.restante / pessoas))
  const cobrar = valor === null ? sugerido : lerReais(valor)
  const entregue = recebido.trim() ? lerReais(recebido) : null
  const troco = forma === 'dinheiro' && entregue !== null && cobrar !== null ? entregue - cobrar : null

  async function ajustar(ajuste: { desconto?: number; taxaPercentual?: number }) {
    const r = await ajustarComanda(conta.id, ajuste)
    setErro(r.ok ? null : r.erro)
    setValor(null)
  }
  function salvarDesconto() {
    const lido = desconto.trim() ? lerReais(desconto) : 0
    if (lido === null) return setErro('Escreva o desconto assim: 5,00.')
    if (lido !== conta.desconto) void ajustar({ desconto: lido })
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
      <div className="grid grid-cols-2 items-end gap-3">
        <label><span className="mb-1 block text-sm font-semibold">Desconto (R$)</span>
          <input className="campo tabular-nums" inputMode="decimal" placeholder="0,00" value={desconto} onChange={(e) => setDesconto(e.target.value)} onBlur={salvarDesconto} />
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-2">
          <input type="checkbox" className="size-5 accent-tomate" checked={conta.taxaPercentual > 0} disabled={taxaServico === 0 && conta.taxaPercentual === 0}
            onChange={(e) => void ajustar({ taxaPercentual: e.target.checked ? taxaServico : 0 })} />Taxa de {conta.taxaPercentual || taxaServico}%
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
