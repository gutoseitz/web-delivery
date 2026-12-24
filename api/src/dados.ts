import type { Cliente, ConfigLoja, Cupom, GrupoOpcoes, Pedido, Produto } from '../../comum/tipos.ts'
import type { Consulta, Linha } from './banco.ts'

const paraProduto = (l: Linha): Produto => ({
  id: l.id, nome: l.nome, descricao: l.descricao, categoria: l.categoria, preco: l.preco, disponivel: l.disponivel,
  foto: l.foto ?? undefined, figura: l.figura ?? undefined, ingredientes: l.ingredientes ?? undefined, grupos: l.grupos,
})

const paraCupom = (l: Linha): Cupom => ({
  codigo: l.codigo, tipo: l.tipo, valor: l.valor, minimo: l.minimo,
  soPrimeiroPedido: l.so_primeiro_pedido, validade: l.validade ?? undefined, ativo: l.ativo,
})

export const paraPedido = (l: Linha): Pedido => ({
  id: l.id, numero: l.numero, clienteId: l.cliente_id ?? undefined, comandaId: l.comanda_id ?? undefined, clienteNome: l.cliente_nome, clienteTelefone: l.cliente_telefone,
  itens: l.itens, entrega: l.entrega, endereco: l.endereco ?? undefined, pagamento: l.pagamento ?? undefined,
  trocoPara: l.troco_para ?? undefined, cupom: l.cupom ?? undefined,
  subtotal: l.subtotal, frete: l.frete, desconto: l.desconto, total: l.total, status: l.status, historico: l.historico,
})

export const paraCliente = (l: Linha): Cliente => ({
  id: l.id, nome: l.nome, email: l.email, telefone: l.telefone, endereco: l.endereco ?? undefined,
})

export async function lerLoja(c: Consulta): Promise<{ loja: ConfigLoja; aberta: boolean }> {
  const { dados, aberta } = (await c.query('select dados, aberta from loja')).rows[0]
  return { loja: dados, aberta }
}

export const lerProdutos = async (c: Consulta) =>
  (await c.query('select * from produtos order by ordem')).rows.map(paraProduto)

export const lerGrupos = async (c: Consulta) =>
  (await c.query('select id, nome, minimo, maximo, opcoes from grupos order by ordem')).rows as GrupoOpcoes[]

// A data sai como texto: convertida para Date, poderia mudar de dia conforme o fuso.
const CUPOM = "select codigo, tipo, valor, minimo, so_primeiro_pedido, to_char(validade, 'YYYY-MM-DD') as validade, ativo from cupons"

export const lerCupons = async (c: Consulta) =>
  (await c.query(`${CUPOM} order by criado_em desc, codigo`)).rows.map(paraCupom)

export async function lerCupom(c: Consulta, codigo: string): Promise<Cupom | undefined> {
  const { rows } = await c.query(`${CUPOM} where codigo = $1`, [codigo])
  return rows[0] && paraCupom(rows[0])
}

export const contarPedidos = async (c: Consulta, clienteId: string): Promise<number> =>
  (await c.query("select count(*)::int as n from pedidos where cliente_id = $1 and status <> 'cancelado'", [clienteId])).rows[0].n
