import { useEffect, useState, type FormEvent } from 'react'
import { lerReais, reais } from '@comum/dinheiro.ts'
import { NOME_FORMA, totalPorForma } from '@comum/salao.ts'
import { dataHora, hora } from '@comum/status.ts'
import type { Caixa, Movimento, Resultado } from '@comum/tipos.ts'
import { Aviso, Campo } from '../../components/Campo'
import { abrirCaixa, fecharCaixa, movimentarCaixa, useSalao } from '../../store/salao'

const TIPO = { venda: 'Venda', sangria: 'Retirada', suprimento: 'Reforço' }

function LinhaMovimento({ m }: { m: Movimento }) {
  const saida = m.tipo === 'sangria'
  return (
    <li className="flex justify-between gap-4 border-b border-linha py-2.5 last:border-0">
      <span className="min-w-0 break-words">{m.tipo === 'venda' ? m.descricao : `${TIPO[m.tipo]}: ${m.descricao}`}<span className="block text-sm text-tinta-suave">{hora(m.em)}, {NOME_FORMA[m.forma]}, por {m.por}</span></span>
      <span className={`font-semibold tabular-nums ${saida ? 'text-tomate' : ''}`}>{saida ? '−' : ''}{reais(m.valor)}</span>
    </li>
  )
}

function Diferenca({ c }: { c: Caixa }) {
  const d = (c.contado ?? 0) - c.esperado
  if (d === 0) return <span className="text-alface">Caixa certo</span>
  return <span className="text-tomate">{d > 0 ? 'Sobrou' : 'Faltou'} {reais(Math.abs(d))}</span>
}

/** Formulário curto com um valor em reais e, às vezes, um motivo. */
function FormValor({ rotulo, botao, motivo, primario, aoEnviar }: {
  rotulo: string; botao: string; motivo?: boolean; primario?: boolean; aoEnviar: (valor: number, motivo: string) => Promise<Resultado>
}) {
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const dados = new FormData(form)
    const valor = lerReais(String(dados.get('valor') ?? ''))
    if (valor === null) return setErro('Escreva o valor assim: 100,00.')
    setEnviando(true)
    const r = await aoEnviar(valor, String(dados.get('motivo') ?? '').trim())
    setEnviando(false)
    setErro(r.ok ? null : r.erro)
    if (r.ok) form.reset()
  }
  return (
    <form onSubmit={enviar} className="grid gap-3">
      <Campo rotulo={rotulo} name="valor" required inputMode="decimal" />
      {motivo && <Campo rotulo="Motivo" name="motivo" required maxLength={80} />}
      {erro && <Aviso>{erro}</Aviso>}
      <button className={`botao ${primario ? 'botao-primario' : 'botao-contorno'}`} disabled={enviando}>{botao}</button>
    </form>
  )
}

function Aberto({ caixa }: { caixa: Caixa }) {
  const [tipo, setTipo] = useState<'sangria' | 'suprimento'>('sangria')
  const formas = totalPorForma(caixa.movimentos)
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_22rem]">
      <section className="rounded-2xl bg-white p-5">
        <p className="text-tinta-suave">Aberto às {hora(caixa.abertoEm)} por {caixa.abertoPor}, com {reais(caixa.fundo)} de troco.</p>
        <dl className="mt-4 grid grid-cols-2 gap-4 tabular-nums sm:grid-cols-4">
          <div><dt className="text-sm text-tinta-suave">Dinheiro na gaveta</dt><dd className="text-2xl font-bold">{reais(caixa.esperado)}</dd></div>
          {(Object.keys(NOME_FORMA) as (keyof typeof NOME_FORMA)[]).map((f) => (
            <div key={f}><dt className="text-sm text-tinta-suave">Vendas em {NOME_FORMA[f]}</dt><dd className="text-lg font-semibold">{reais(formas[f])}</dd></div>
          ))}
        </dl>
        <h2 className="mt-7 mb-1 text-lg font-bold">Movimentos</h2>
        {caixa.movimentos.length === 0 ? <p className="text-tinta-suave">As vendas recebidas aparecem aqui.</p> : <ul>{caixa.movimentos.map((m) => <LinhaMovimento key={m.id} m={m} />)}</ul>}
      </section>
      <div className="grid gap-5">
        <section className="rounded-2xl bg-white p-5">
          <h2 className="mb-3 text-lg font-bold">Fechar o caixa</h2>
          <FormValor rotulo="Dinheiro contado na gaveta (R$)" botao="Fechar caixa" primario aoEnviar={async (v) => confirm(`Fechar o caixa com ${reais(v)} em dinheiro?`) ? fecharCaixa(v) : { ok: false, erro: 'O caixa continua aberto.' }} />
        </section>
        <section className="rounded-2xl bg-white p-5">
          <h2 className="mb-3 text-lg font-bold">Retirar ou reforçar</h2>
          <div className="mb-3 flex gap-2" role="group" aria-label="Tipo de movimento">
            {(['sangria', 'suprimento'] as const).map((t) => (
              <button key={t} type="button" aria-pressed={tipo === t} onClick={() => setTipo(t)} className={`min-h-11 flex-1 rounded-xl border-2 font-semibold ${tipo === t ? 'border-tomate bg-tomate-claro/60' : 'border-linha'}`}>{TIPO[t]}</button>
            ))}
          </div>
          <FormValor key={tipo} rotulo="Valor em dinheiro (R$)" motivo botao={`Registrar ${TIPO[tipo].toLowerCase()}`} aoEnviar={(v, m) => movimentarCaixa(tipo, v, m)} />
        </section>
      </div>
    </div>
  )
}

export function PainelCaixa() {
  const { caixa, lerCaixa } = useSalao()
  useEffect(() => { void lerCaixa() }, [lerCaixa])
  if (!caixa) return <p role="status">Abrindo o caixa...</p>
  return (
    <>
      <h1 className="mb-5 text-2xl font-bold">{caixa.aberto ? 'Caixa aberto' : 'Caixa fechado'}</h1>
      {caixa.aberto ? <Aberto key={caixa.aberto.id} caixa={caixa.aberto} /> : (
        <section className="max-w-sm rounded-2xl bg-white p-5">
          <FormValor rotulo="Dinheiro para troco na gaveta (R$)" botao="Abrir caixa" primario aoEnviar={(v) => abrirCaixa(v)} />
        </section>
      )}
      {caixa.anteriores.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-lg font-bold">Fechamentos anteriores</h2>
          <ul className="rounded-2xl bg-white px-5">
            {caixa.anteriores.map((c) => {
              const formas = totalPorForma(c.movimentos)
              return (
                <li key={c.id} className="border-b border-linha last:border-0">
                  <details>
                    <summary className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 py-2"><span>{dataHora(c.fechadoEm!)}, por {c.fechadoPor}</span><span className="font-semibold tabular-nums">{reais(formas.pix + formas.cartao + formas.dinheiro)}</span></summary>
                    <p className="pb-2 tabular-nums">Pix {reais(formas.pix)}, cartão {reais(formas.cartao)}, dinheiro {reais(formas.dinheiro)}. Contado {reais(c.contado ?? 0)}, esperado {reais(c.esperado)}. <b><Diferenca c={c} /></b></p>
                    <ul className="pb-3">{c.movimentos.map((m) => <LinhaMovimento key={m.id} m={m} />)}</ul>
                  </details>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </>
  )
}
