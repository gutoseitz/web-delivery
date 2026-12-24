import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { reais } from '@comum/dinheiro.ts'
import { NOME_FORMA } from '@comum/salao.ts'
import { dataHora, hora } from '@comum/status.ts'
import type { Comanda, ContaFechada, ItemPedido, Pedido } from '@comum/tipos.ts'
import { textoEndereco, textoPagamento } from '../lib/textos'
import { useImpressao } from '../store/impressao'
import { useLoja } from '../store/loja'

const cobrados = (p: Pedido) => (p.status === 'cancelado' ? [] : p.itens.filter((i) => !i.cancelado))

function Escolhas({ i }: { i: ItemPedido }) {
  return (
    <>
      {i.escolhas?.map((e) => <div key={e.grupo}>{e.grupo}: <b>{e.opcoes.join(', ')}</b></div>)}
      {i.sem.length > 0 && <div><b>SEM</b> {i.sem.join(', ')}</div>}
      {i.com.length > 0 && <div><b>MAIS</b> {i.com.join(', ')}</div>}
      {i.observacao && <div><b>OBS.:</b> {i.observacao}</div>}
    </>
  )
}

/** Via da cozinha: letras grandes e sem preços. Na entrega, leva os dados para o entregador. */
function Cozinha({ pedido: p }: { pedido: Pedido }) {
  return (
    <>
      <h1>{p.entrega === 'local' ? p.clienteNome : p.entrega === 'entrega' ? 'ENTREGA' : 'RETIRADA'}</h1>
      <p className="centro">Pedido <b>{p.numero}</b>, {dataHora(p.historico[0].em)}</p>
      <hr />
      {cobrados(p).map((i, n) => <div key={n} className="item"><div className="grande">{i.quantidade}x {i.nome}</div><Escolhas i={i} /></div>)}
      {p.entrega !== 'local' && (
        <>
          <hr />
          <p><b>{p.clienteNome}</b><br />{p.clienteTelefone}</p>
          {p.endereco && <p>{textoEndereco(p.endereco)}</p>}
          <p>{textoPagamento(p)}<br /><b>Total {reais(p.total)}</b></p>
        </>
      )}
    </>
  )
}

const Valor = ({ nome, valor, forte }: { nome: ReactNode; valor: string; forte?: boolean }) =>
  <div className={`linha ${forte ? 'forte' : ''}`}><span>{nome}</span><span>{valor}</span></div>

function Conta({ conta: c }: { conta: Comanda | ContaFechada }) {
  const nome = useLoja((s) => s.loja.nome)
  const fechadaEm = 'fechadaEm' in c ? c.fechadaEm : null
  return (
    <>
      <h1>{nome}</h1>
      <p className="centro"><b>{c.nome}</b><br />Abertura {dataHora(c.abertaEm)}{fechadaEm && <><br />Fechamento {dataHora(fechadaEm)}</>}</p>
      <hr />
      {c.pedidos.flatMap(cobrados).map((i, n) => (
        <div key={n} className="item">
          <Valor nome={`${i.quantidade}x ${i.nome}`} valor={reais(i.precoUnitario * i.quantidade)} />
          {i.quantidade > 1 && <div className="miudo">{reais(i.precoUnitario)} cada</div>}
        </div>
      ))}
      <hr />
      <Valor nome="Consumo" valor={reais(c.subtotal)} />
      {c.desconto > 0 && <Valor nome={`Desconto${c.descontoPercentual ? ` (${c.descontoPercentual}%)` : ''}`} valor={`-${reais(c.desconto)}`} />}
      {c.taxa > 0 && <Valor nome={`Taxa de serviço (${c.taxaPercentual}%, opcional)`} valor={reais(c.taxa)} />}
      <Valor nome="TOTAL" valor={reais(c.total)} forte />
      {c.pagamentos.map((m) => <Valor key={m.id} nome={`${NOME_FORMA[m.forma]}, ${hora(m.em)}`} valor={reais(m.valor)} />)}
      {c.pago > 0 && c.restante > 0 && <Valor nome="FALTA PAGAR" valor={reais(c.restante)} forte />}
      <hr />
      <p className="centro miudo">Conferência de consumo. Não é documento fiscal.</p>
    </>
  )
}

/** Fica fora da página e só aparece no papel. O estilo está em index.css, em `.papel`. */
export function Impressao() {
  const papel = useImpressao((s) => s.papel)
  if (!papel) return null
  return createPortal(
    <div className="papel">{papel.tipo === 'cozinha' ? <Cozinha pedido={papel.pedido} /> : <Conta conta={papel.conta} />}</div>, document.body)
}
