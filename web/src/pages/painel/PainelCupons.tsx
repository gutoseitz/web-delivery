import { useState, type FormEvent } from 'react'
import { Aviso, Campo } from '../../components/Campo'
import { lerReais, reais } from '@comum/dinheiro.ts'
import { descreverCupom, hojeISO } from '@comum/precos.ts'
import { normalizarCodigo, useLoja } from '../../store/loja'
import type { Cupom, TipoCupom } from '@comum/tipos.ts'

function regras(c: Cupom): string {
  return [
    descreverCupom(c),
    c.minimo > 0 && `a partir de ${reais(c.minimo)}`,
    c.soPrimeiroPedido && 'só no primeiro pedido',
    c.validade && `até ${c.validade.split('-').reverse().join('/')}`,
  ].filter(Boolean).join(', ')
}

export function PainelCupons() {
  const { cupons, pedidos, criarCupom, alternarCupom } = useLoja()
  const [tipo, setTipo] = useState<TipoCupom>('percentual')
  const [erro, setErro] = useState<string | null>(null)

  async function criar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const dados = new FormData(form)
    const ler = (n: string) => String(dados.get(n) ?? '').trim()

    const codigo = normalizarCodigo(ler('codigo'))
    if (!/^[A-Z0-9]{3,15}$/.test(codigo)) return setErro('O código precisa ter de 3 a 15 letras ou números, sem espaço nem acento.')
    let valor = 0
    if (tipo === 'percentual') {
      valor = Number(ler('valor'))
      if (!Number.isInteger(valor) || valor < 1 || valor > 100) return setErro('O percentual vai de 1 a 100, sem casas decimais.')
    } else if (tipo === 'valor') {
      const lido = lerReais(ler('valor'))
      if (!lido) return setErro('Escreva o desconto assim: 15,00.')
      valor = lido
    }
    const minimo = ler('minimo') ? lerReais(ler('minimo')) : 0
    if (minimo === null) return setErro('Escreva o pedido mínimo assim: 50,00.')

    const r = await criarCupom({ codigo, tipo, valor, minimo, soPrimeiroPedido: dados.has('primeiro'), validade: ler('validade') || undefined })
    if (!r.ok) return setErro(r.erro)
    setErro(null)
    setTipo('percentual')
    form.reset()
  }

  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">Cupons</h1>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
        <ul className="rounded-2xl bg-white px-5">
          {cupons.map((c) => {
            const usos = pedidos.filter((p) => p.cupom === c.codigo && p.status !== 'cancelado').length
            const vencido = !!c.validade && c.validade < hojeISO()
            return (
              <li key={c.codigo} className="flex items-center gap-4 border-b border-linha py-4 last:border-0">
                <div className={`min-w-0 flex-1 ${c.ativo && !vencido ? '' : 'text-tinta-suave'}`}>
                  <p className="text-lg font-bold break-all">{c.codigo}{vencido ? ' (vencido)' : !c.ativo && ' (desativado)'}</p>
                  <p>{regras(c)}</p>
                  <p className="text-sm text-tinta-suave">{usos === 0 ? 'Ainda não usado' : `Usado em ${usos} ${usos === 1 ? 'pedido' : 'pedidos'}`}</p>
                </div>
                <button className="botao botao-contorno" aria-label={`${c.ativo ? 'Desativar' : 'Ativar'} ${c.codigo}`} onClick={() => void alternarCupom(c.codigo, !c.ativo)}>{c.ativo ? 'Desativar' : 'Ativar'}</button>
              </li>
            )
          })}
        </ul>
        <form onSubmit={criar} className="grid gap-4 rounded-2xl bg-white p-5">
          <h2 className="text-lg font-bold">Novo cupom</h2>
          <Campo rotulo="Código" name="codigo" required maxLength={15} autoComplete="off" className="[&_input]:uppercase" />
          <label><span className="mb-1 block text-sm font-semibold">Desconto</span>
            <select className="campo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoCupom)}>
              <option value="percentual">Percentual</option><option value="valor">Valor em reais</option><option value="frete">Frete grátis</option>
            </select>
          </label>
          {tipo !== 'frete' && <Campo key={tipo} rotulo={tipo === 'percentual' ? 'Percentual (%)' : 'Valor (R$)'} name="valor" required inputMode="decimal" />}
          <Campo rotulo="Pedido mínimo (R$, opcional)" name="minimo" inputMode="decimal" />
          <Campo rotulo="Válido até (opcional)" name="validade" type="date" min={hojeISO()} />
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="primeiro" className="size-5 accent-tomate" />Só no primeiro pedido</label>
          {erro && <Aviso>{erro}</Aviso>}
          <button className="botao botao-primario">Criar cupom</button>
        </form>
      </div>
    </>
  )
}
