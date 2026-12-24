import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { Aviso, Campo } from '../../components/Campo'
import { ResumoValores } from '../../components/ResumoValores'
import { lerReais, reais } from '@comum/dinheiro.ts'
import { calcularSubtotal, calcularTotais, descreverCupom, precoUnitario, recusaCupom } from '@comum/precos.ts'
import { detalhesItem } from '../../lib/textos'
import { useCarrinho } from '../../store/carrinho'
import { normalizarCodigo, pedidosValidos, useLoja } from '../../store/loja'
import type { FormaEntrega, FormaPagamento } from '@comum/tipos.ts'

function Opcao({ nome, valor, atual, aoMudar, titulo, detalhe }: {
  nome: string; valor: string; atual: string; aoMudar: () => void; titulo: string; detalhe?: string
}) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 border-linha px-4 py-2.5 has-checked:border-tomate has-checked:bg-tomate-claro/60">
      <input type="radio" name={nome} value={valor} checked={atual === valor} onChange={aoMudar} className="size-5 accent-tomate" />
      <span><span className="block font-semibold">{titulo}</span>{detalhe && <span className="block text-sm text-tinta-suave">{detalhe}</span>}</span>
    </label>
  )
}

export function Finalizar() {
  const { cliente, grupos, loja, produtos, pedidos, consultarCupom, fazerPedido } = useLoja()
  const { itens, cupom, definirCupom, esvaziar } = useCarrinho()
  const navegar = useNavigate()
  const [entrega, setEntrega] = useState<FormaEntrega>('entrega')
  const [pagamento, setPagamento] = useState<FormaPagamento>('pix')
  const [textoCupom, setTextoCupom] = useState('')
  const [erroCupom, setErroCupom] = useState<string>()
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  if (!loja.modulos.delivery) return <Navigate to="/" replace />
  if (!cliente) return <Navigate to="/entrar?voltar=/finalizar" replace />
  if (itens.length === 0) {
    return (
      <div className="mx-auto max-w-md px-4 pt-20 text-center">
        <h1 className="font-display text-3xl">Seu carrinho está vazio</h1>
        <Link to="/" className="botao botao-primario mt-6">Ver cardápio</Link>
      </div>
    )
  }

  const subtotal = calcularSubtotal(itens, produtos, grupos)
  const ctx = { subtotal, entrega, pedidosAnteriores: pedidosValidos(pedidos, cliente.id) }
  const recusa = cupom ? recusaCupom(cupom, ctx) : null
  const totais = calcularTotais(subtotal, loja.frete, entrega, recusa || !cupom ? undefined : cupom)

  async function aplicarCupom() {
    const novo = normalizarCodigo(textoCupom)
    if (!novo) return
    const r = await consultarCupom({ codigo: novo, subtotal, entrega })
    setErroCupom(r.ok ? undefined : r.erro)
    if (r.ok) { definirCupom(r.valor); setTextoCupom('') }
  }

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const dados = new FormData(e.currentTarget)
    const ler = (nome: string) => String(dados.get(nome) ?? '').trim()
    let trocoPara: number | undefined
    if (pagamento === 'dinheiro' && ler('troco')) {
      const valor = lerReais(ler('troco'))
      if (valor === null) return setErro('Escreva o valor do troco assim: 100,00.')
      trocoPara = valor
    }
    setErro(null)
    setEnviando(true)
    const r = await fazerPedido({
      itens, entrega, pagamento, trocoPara,
      endereco: entrega === 'entrega'
        ? { rua: ler('rua'), numero: ler('numero'), bairro: ler('bairro'), complemento: ler('complemento') }
        : undefined,
      codigoCupom: cupom && !recusa ? cupom.codigo : undefined,
      totalEsperado: totais.total,
    })
    setEnviando(false)
    if (!r.ok) return setErro(r.erro)
    navegar(`/pedidos/${r.valor.id}`, { replace: true })
    esvaziar()
  }

  return (
    <form onSubmit={enviar} className="mx-auto grid max-w-6xl gap-10 px-4 pt-10 sm:px-6 lg:grid-cols-[1fr_24rem]">
      <div className="grid content-start gap-9">
        <h1 className="font-display text-4xl">Finalizar pedido</h1>
        <fieldset>
          <legend className="mb-3 text-xl font-bold">Como você quer receber?</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Opcao nome="entrega" valor="entrega" atual={entrega} aoMudar={() => setEntrega('entrega')} titulo="Entrega" detalhe={`${loja.tempoEntrega}, ${reais(loja.frete)}`} />
            <Opcao nome="entrega" valor="retirada" atual={entrega} aoMudar={() => setEntrega('retirada')} titulo="Retirar na loja" detalhe={`${loja.tempoRetirada}, grátis`} />
          </div>
          {entrega === 'entrega' && (
            <div className="mt-5 grid gap-4 sm:grid-cols-6">
              <Campo rotulo="Rua" name="rua" required autoComplete="address-line1" defaultValue={cliente.endereco?.rua} className="sm:col-span-4" />
              <Campo rotulo="Número" name="numero" required defaultValue={cliente.endereco?.numero} className="sm:col-span-2" />
              <Campo rotulo="Bairro" name="bairro" required defaultValue={cliente.endereco?.bairro} className="sm:col-span-3" />
              <Campo rotulo="Complemento (opcional)" name="complemento" defaultValue={cliente.endereco?.complemento} className="sm:col-span-3" />
            </div>
          )}
        </fieldset>
        <fieldset>
          <legend className="mb-3 text-xl font-bold">Pagamento {entrega === 'entrega' ? 'na entrega' : 'na retirada'}</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            <Opcao nome="pagamento" valor="pix" atual={pagamento} aoMudar={() => setPagamento('pix')} titulo="Pix" />
            <Opcao nome="pagamento" valor="cartao" atual={pagamento} aoMudar={() => setPagamento('cartao')} titulo="Cartão" />
            <Opcao nome="pagamento" valor="dinheiro" atual={pagamento} aoMudar={() => setPagamento('dinheiro')} titulo="Dinheiro" />
          </div>
          {pagamento === 'dinheiro' && <Campo rotulo="Troco para quanto? (opcional)" name="troco" inputMode="decimal" placeholder="100,00" className="mt-4 max-w-60" />}
        </fieldset>
      </div>

      <aside className="h-fit rounded-3xl bg-fundo p-6 lg:sticky lg:top-24">
        <h2 className="text-xl font-bold">Resumo</h2>
        <ul className="mt-3 mb-5 grid gap-3">
          {itens.map((item) => {
            const produto = produtos.find((p) => p.id === item.produtoId)
            if (!produto) return null
            return (
              <li key={item.id} className="flex justify-between gap-3">
                <span className="min-w-0"><span className="font-semibold">{item.quantidade}× {produto.nome}</span>
                  <span className="block text-sm break-words text-tinta-suave">{detalhesItem(item, produto, grupos)}</span></span>
                <span className="tabular-nums">{reais(precoUnitario(produto, item, grupos) * item.quantidade)}</span>
              </li>
            )
          })}
        </ul>
        {cupom ? (
          <div className="mb-5 rounded-xl bg-white p-3">
            <div className="flex items-center justify-between gap-2">
              <span><b>{cupom.codigo}</b><span className="block text-sm text-tinta-suave">{descreverCupom(cupom)}</span></span>
              <button type="button" className="min-h-11 px-2 font-semibold underline underline-offset-4" onClick={() => definirCupom(null)}>Remover</button>
            </div>
            {recusa && <p role="status" className="text-sm font-medium text-tomate">Não aplicado. {recusa}</p>}
          </div>
        ) : (
          <div className="mb-5 flex items-start gap-2">
            <Campo rotulo="Cupom de desconto" value={textoCupom} erro={erroCupom} className="flex-1" autoCapitalize="characters" autoComplete="off"
              onChange={(e) => { setTextoCupom(e.target.value); setErroCupom(undefined) }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void aplicarCupom() } }} />
            <button type="button" className="botao botao-contorno mt-6 bg-white" onClick={aplicarCupom}>Aplicar</button>
          </div>
        )}
        <ResumoValores {...totais} cupom={cupom?.codigo} />
        <div className="mt-5 grid gap-3">
          {erro && <Aviso>{erro}</Aviso>}
          <button className="botao botao-primario w-full text-lg" disabled={enviando}>{enviando ? 'Enviando...' : 'Fazer pedido'}</button>
        </div>
      </aside>
    </form>
  )
}
