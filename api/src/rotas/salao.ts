import { Router } from 'express'
import { montarPedido } from '../../../comum/pedido.ts'
import { calcularConta, dinheiroEsperado, subtotalComanda } from '../../../comum/salao.ts'
import type { Caixa, Comanda, ContaFechada, FormaPagamento, HistoricoContas, ItemPedido, Movimento, Pedido, Vendas } from '../../../comum/tipos.ts'
import type { Banco, Consulta, Linha } from '../banco.ts'
import { lerGrupos, lerLoja, lerProdutos, paraPedido } from '../dados.ts'
import type { Eventos } from '../eventos.ts'
import { Recusa, so } from '../seguranca.ts'
import { esquemas, validar, validarId } from '../validacao.ts'

const LIMITE_HISTORICO = 300

const iso = (d: Date | string) => new Date(d).toISOString()

const paraMovimento = (l: Linha): Movimento => ({
  id: l.id, tipo: l.tipo, forma: l.forma, valor: l.valor, descricao: l.descricao, por: l.por, em: iso(l.em),
})

/** Completa as linhas de `comandas` com pedidos, pagamentos e valores. */
async function montarComandas(c: Consulta, linhas: Linha[]): Promise<Comanda[]> {
  if (linhas.length === 0) return []
  const ids = linhas.map((l) => l.id)
  const pedidos = (await c.query('select * from pedidos where comanda_id = any($1::uuid[]) order by numero', [ids])).rows.map(paraPedido)
  const pagamentos = (await c.query('select * from movimentos where comanda_id = any($1::uuid[]) order by em', [ids])).rows
  return linhas.map((l) => {
    const daConta = pedidos.filter((p) => p.comandaId === l.id)
    const pagos = pagamentos.filter((m) => m.comanda_id === l.id).map(paraMovimento)
    const subtotal = subtotalComanda(daConta)
    const pago = pagos.reduce((s, m) => s + m.valor, 0)
    return {
      id: l.id, mesaId: l.mesa_id ?? undefined, nome: l.nome, abertaEm: iso(l.aberta_em), abertaPor: l.aberta_por,
      taxaPercentual: l.taxa_percentual, descontoPercentual: l.desconto_percentual, pedidos: daConta, pagamentos: pagos, subtotal, pago,
      ...calcularConta({ subtotal, desconto: l.desconto, descontoPercentual: l.desconto_percentual, taxaPercentual: l.taxa_percentual, pago }),
    }
  })
}

/** Com `id`, a conta pedida; sem, todas as abertas. */
const lerComandas = async (c: Consulta, id?: string) => montarComandas(c, (await c.query(
  "select * from comandas where status = 'aberta' and ($1::uuid is null or id = $1) order by aberta_em", [id ?? null])).rows)

/** Trava a conta até o fim da transação: dois celulares não pagam nem lançam por cima um do outro. */
async function travarComanda(c: Consulta, id: string): Promise<Comanda> {
  await c.query('select 1 from comandas where id = $1 for update', [id])
  const [comanda] = await lerComandas(c, id)
  if (!comanda) throw new Recusa(409, 'Essa conta já foi fechada.')
  return comanda
}

/** Depois de tirar itens: fecha a conta que ficou quitada ou sem nada. */
export async function acertarComanda(c: Consulta, id: string) {
  const [conta] = await lerComandas(c, id)
  if (!conta || conta.restante > 0) return conta
  const status = conta.subtotal > 0 ? 'fechada' : 'cancelada'
  await c.query('update comandas set status = $2, fechada_em = now(), desconto = $3, taxa = $4, total = $5 where id = $1',
    [id, status, conta.desconto, conta.taxa, conta.total])
  return conta
}

/** Impede tirar da conta algo que já foi pago. `retirado` é o valor que sairia. */
function conferirPago(conta: Comanda, retirado: number) {
  const depois = calcularConta({ ...conta, subtotal: conta.subtotal - retirado })
  if (depois.restante < 0) throw new Recusa(409, 'Parte dessa conta já foi paga. O valor restante não cobre esse cancelamento.')
}

export async function conferirCancelamento(c: Consulta, pedidoId: string) {
  const p = (await c.query('select comanda_id, total, status from pedidos where id = $1', [pedidoId])).rows[0]
  if (!p?.comanda_id || p.status === 'cancelado') return
  conferirPago(await travarComanda(c, p.comanda_id), p.total)
}

const caixaAberto = async (c: Consulta): Promise<Linha | undefined> =>
  (await c.query('select * from caixas where fechado_em is null for update')).rows[0]

const inserirMovimento = (c: Consulta, caixaId: string, m: Omit<Movimento, 'id' | 'em'>, comandaId?: string) =>
  c.query('insert into movimentos (caixa_id, tipo, forma, valor, descricao, por, comanda_id) values ($1,$2,$3,$4,$5,$6,$7)',
    [caixaId, m.tipo, m.forma, m.valor, m.descricao, m.por, comandaId ?? null])

/** Pedido do site concluído entra no caixa aberto. Sem caixa aberto, aparece só no relatório de vendas. */
export async function registrarVenda(c: Consulta, p: Pedido, por: string) {
  const caixa = await caixaAberto(c)
  if (caixa && p.pagamento && p.total > 0) {
    await inserirMovimento(c, caixa.id, { tipo: 'venda', forma: p.pagamento, valor: p.total, descricao: `Pedido ${p.numero}`, por })
  }
}

async function lerCaixas(c: Consulta, limite: number): Promise<Caixa[]> {
  const caixas = (await c.query('select * from caixas order by aberto_em desc limit $1', [limite])).rows
  const movimentos = (await c.query('select * from movimentos where caixa_id = any($1::uuid[]) order by em desc', [caixas.map((l) => l.id)])).rows
  return caixas.map((l) => {
    const dele = movimentos.filter((m) => m.caixa_id === l.id).map(paraMovimento)
    return {
      id: l.id, abertoPor: l.aberto_por, abertoEm: iso(l.aberto_em), fundo: l.fundo,
      fechadoPor: l.fechado_por ?? undefined, fechadoEm: l.fechado_em ? iso(l.fechado_em) : undefined,
      esperado: l.esperado ?? dinheiroEsperado(l.fundo, dele), contado: l.contado ?? undefined, movimentos: dele,
    }
  })
}

export function rotasSalao({ banco, eventos, fuso }: { banco: Banco; eventos: Eventos; fuso: string }) {
  const r = Router()
  const recebe = so('dono', 'caixa')

  r.get('/salao', async (_req, res) => {
    const [mesas, comandas, caixa] = await Promise.all([
      banco.query('select id, nome from mesas order by ordem'), lerComandas(banco),
      banco.query('select 1 from caixas where fechado_em is null'),
    ])
    res.json({ mesas: mesas.rows, comandas, caixaAberto: caixa.rows.length > 0 })
  })

  r.get('/salao/historico', recebe, async (req, res) => {
    const { de, ate } = validar(esquemas.periodo, req.query)
    const { rows } = await banco.query(
      `select * from comandas where status <> 'aberta' and (fechada_em at time zone $3)::date between $1::date and $2::date
       order by fechada_em desc limit $4`, [de, ate, fuso, LIMITE_HISTORICO + 1])
    const linhas = rows.slice(0, LIMITE_HISTORICO)
    const contas = (await montarComandas(banco, linhas)).map((conta, i): ContaFechada => {
      const l = linhas[i]
      // Vale o que foi gravado no fechamento, mesmo que a regra de cálculo mude depois.
      return { ...conta, tipo: l.tipo, situacao: l.status, fechadaEm: iso(l.fechada_em), desconto: l.desconto, taxa: l.taxa, total: l.total, restante: 0 }
    })
    const historico: HistoricoContas = { contas, incompleto: rows.length > LIMITE_HISTORICO }
    res.json(historico)
  })

  r.post('/salao/lancar', async (req, res) => {
    const { destino, itens, totalEsperado } = validar(esquemas.lancamento, req.body)
    const por = res.locals.equipe.nome
    const comandaId = await banco.transacao(async (c) => {
      const { loja, aberta } = await lerLoja(c)
      if (!loja.modulos.salao) throw new Recusa(422, 'O consumo no local está desligado em Painel > Loja.')
      const montado = montarPedido({ itens, entrega: 'local', totalEsperado },
        { loja, aberta, produtos: await lerProdutos(c), grupos: await lerGrupos(c), pedidosAnteriores: 0 })
      if (!montado.ok) throw new Recusa(422, montado.erro)

      let id: string
      if ('comandaId' in destino) id = destino.comandaId
      else if ('mesaId' in destino) {
        const mesa = (await c.query('select * from mesas where id = $1 for update', [destino.mesaId])).rows[0]
        if (!mesa) throw new Recusa(404, 'Essa mesa não existe mais.')
        // Outro garçom pode ter aberto a mesa agora há pouco: entra na mesma conta.
        id = (await c.query("select id from comandas where mesa_id = $1 and status = 'aberta'", [mesa.id])).rows[0]?.id
          ?? (await c.query("insert into comandas (tipo, mesa_id, nome, aberta_por, taxa_percentual) values ('mesa',$1,$2,$3,$4) returning id",
            [mesa.id, mesa.nome, por, loja.taxaServico])).rows[0].id
      } else {
        id = (await c.query("insert into comandas (tipo, nome, aberta_por) values ('balcao',$1,$2) returning id", [destino.balcao || 'Balcão', por])).rows[0].id
      }
      const conta = await travarComanda(c, id)

      await c.query('select 1 from loja for update') // numeração em sequência, como nos pedidos do site
      const p = montado.valor
      await c.query(
        `insert into pedidos (numero, cliente_nome, cliente_telefone, itens, entrega, comanda_id, subtotal, frete, desconto, total, historico)
         values ((select coalesce(max(numero), 100) + 1 from pedidos), $1, '', $2::jsonb, 'local', $3, $4, 0, 0, $4, $5::jsonb)`,
        [conta.nome, JSON.stringify(p.itens), id, p.total, JSON.stringify([{ status: 'recebido', em: new Date().toISOString() }])])
      return id
    })
    eventos.pedidoMudou()
    eventos.salaoMudou()
    res.status(201).json({ comandaId })
  })

  r.post('/salao/comandas/:id/mover', async (req, res) => {
    const id = validarId(req.params.id, 'Conta não encontrada.')
    const { mesaId } = validar(esquemas.mover, req.body)
    await banco.transacao(async (c) => {
      const mesa = (await c.query('select * from mesas where id = $1 for update', [mesaId])).rows[0]
      if (!mesa) throw new Recusa(404, 'Essa mesa não existe mais.')
      await travarComanda(c, id)
      if ((await c.query("select 1 from comandas where mesa_id = $1 and status = 'aberta'", [mesaId])).rows[0]) throw new Recusa(409, `${mesa.nome} já está ocupada.`)
      await c.query('update comandas set mesa_id = $2, nome = $3 where id = $1', [id, mesa.id, mesa.nome])
      await c.query("update pedidos set cliente_nome = $2 where comanda_id = $1", [id, mesa.nome])
    })
    eventos.pedidoMudou()
    eventos.salaoMudou()
    res.json(null)
  })

  r.patch('/salao/comandas/:id', recebe, async (req, res) => {
    const id = validarId(req.params.id, 'Conta não encontrada.')
    const m = validar(esquemas.ajusteConta, req.body)
    await banco.transacao(async (c) => {
      const conta = await travarComanda(c, id)
      // Dar desconto de um jeito desfaz o outro.
      const descontoPercentual = m.descontoPercentual ?? (m.desconto === undefined ? conta.descontoPercentual : 0)
      const taxaPercentual = m.taxaPercentual ?? conta.taxaPercentual
      const nova = calcularConta({ ...conta, desconto: m.desconto ?? (m.descontoPercentual === undefined ? conta.desconto : 0), descontoPercentual, taxaPercentual })
      if ((m.desconto ?? 0) > conta.subtotal) throw new Recusa(422, 'O desconto não pode passar do consumo.')
      if (nova.restante < 0) throw new Recusa(409, 'O valor já pago passaria do novo total.')
      await c.query('update comandas set desconto = $2, desconto_percentual = $3, taxa_percentual = $4 where id = $1', [id, nova.desconto, descontoPercentual, taxaPercentual])
      await acertarComanda(c, id)
    })
    eventos.salaoMudou()
    res.json(null)
  })

  r.post('/salao/comandas/:id/pagamentos', recebe, async (req, res) => {
    const id = validarId(req.params.id, 'Conta não encontrada.')
    const { forma, valor } = validar(esquemas.pagamento, req.body)
    const restante = await banco.transacao(async (c) => {
      const conta = await travarComanda(c, id)
      const caixa = await caixaAberto(c)
      if (!caixa) throw new Recusa(409, 'Abra o caixa antes de receber.')
      if (valor > conta.restante) throw new Recusa(422, 'O valor passa do que falta pagar. Atualize a conta e tente de novo.')
      await inserirMovimento(c, caixa.id, { tipo: 'venda', forma, valor, descricao: conta.nome, por: res.locals.equipe.nome }, id)
      return (await acertarComanda(c, id))!.restante
    })
    eventos.salaoMudou()
    res.status(201).json({ restante })
  })

  r.post('/salao/pedidos/:id/itens/:indice/cancelar', recebe, async (req, res) => {
    const id = validarId(req.params.id, 'Pedido não encontrado.')
    await banco.transacao(async (c) => {
      const comandaId = (await c.query('select comanda_id from pedidos where id = $1', [id])).rows[0]?.comanda_id
      if (!comandaId) throw new Recusa(404, 'Pedido não encontrado.')
      const conta = await travarComanda(c, comandaId)
      const pedido = conta.pedidos.find((p) => p.id === id)
      const item = pedido?.itens[Number(req.params.indice)]
      if (!pedido || pedido.status === 'cancelado' || !item || item.cancelado) throw new Recusa(409, 'Esse item já saiu da conta.')
      const valor = item.precoUnitario * item.quantidade
      conferirPago(conta, valor)
      const itens: ItemPedido[] = pedido.itens.map((i) => (i === item ? { ...i, cancelado: true } : i))
      const vazio = itens.every((i) => i.cancelado)
      await c.query(
        `update pedidos set itens = $2::jsonb, subtotal = subtotal - $3, total = total - $3,
           status = case when $4 then 'cancelado' else status end, historico = historico || $5::jsonb where id = $1`,
        [id, JSON.stringify(itens), valor, vazio, JSON.stringify(vazio ? [{ status: 'cancelado', em: new Date().toISOString() }] : [])])
      await acertarComanda(c, comandaId)
    })
    eventos.pedidoMudou()
    eventos.salaoMudou()
    res.json(null)
  })

  r.post('/salao/mesas', so('dono'), async (req, res) => {
    const { nome } = validar(esquemas.mesa, req.body)
    const { rows } = await banco.query('insert into mesas (nome) values ($1) on conflict do nothing returning id', [nome])
    if (!rows[0]) throw new Recusa(409, 'Já existe uma mesa com esse nome.')
    eventos.salaoMudou()
    res.status(201).json(null)
  })

  r.delete('/salao/mesas/:id', so('dono'), async (req, res) => {
    const id = validarId(req.params.id, 'Mesa não encontrada.')
    const { rows } = await banco.query(
      "delete from mesas m where id = $1 and not exists (select 1 from comandas where mesa_id = m.id and status = 'aberta') returning id", [id])
    if (!rows[0]) throw new Recusa(409, 'Feche a conta dessa mesa antes de excluir.')
    eventos.salaoMudou()
    res.json(null)
  })

  r.get('/caixa', recebe, async (_req, res) => {
    const caixas = await lerCaixas(banco, 31)
    res.json({ aberto: caixas.find((c) => !c.fechadoEm) ?? null, anteriores: caixas.filter((c) => c.fechadoEm) })
  })

  r.post('/caixa/abrir', recebe, async (req, res) => {
    const { fundo } = validar(esquemas.abrirCaixa, req.body)
    const { rows } = await banco.query('insert into caixas (aberto_por, fundo) values ($1,$2) on conflict do nothing returning id', [res.locals.equipe.nome, fundo])
    if (!rows[0]) throw new Recusa(409, 'O caixa já está aberto.')
    eventos.salaoMudou()
    res.status(201).json(null)
  })

  r.post('/caixa/movimentos', recebe, async (req, res) => {
    const m = validar(esquemas.movimento, req.body)
    await banco.transacao(async (c) => {
      const caixa = await caixaAberto(c)
      if (!caixa) throw new Recusa(409, 'O caixa está fechado.')
      const feitos = (await c.query('select tipo, forma, valor from movimentos where caixa_id = $1', [caixa.id])).rows as Movimento[]
      if (m.tipo === 'sangria' && m.valor > dinheiroEsperado(caixa.fundo, feitos)) throw new Recusa(422, 'Não há esse valor em dinheiro no caixa.')
      await inserirMovimento(c, caixa.id, { ...m, forma: 'dinheiro', por: res.locals.equipe.nome })
    })
    eventos.salaoMudou()
    res.status(201).json(null)
  })

  r.post('/caixa/fechar', recebe, async (req, res) => {
    const { contado } = validar(esquemas.fecharCaixa, req.body)
    await banco.transacao(async (c) => {
      const caixa = await caixaAberto(c)
      if (!caixa) throw new Recusa(409, 'O caixa já está fechado.')
      const feitos = (await c.query('select tipo, forma, valor from movimentos where caixa_id = $1', [caixa.id])).rows as Movimento[]
      await c.query('update caixas set fechado_em = now(), fechado_por = $2, contado = $3, esperado = $4 where id = $1',
        [caixa.id, res.locals.equipe.nome, contado, dinheiroEsperado(caixa.fundo, feitos)])
    })
    eventos.salaoMudou()
    res.json(null)
  })

  r.get('/vendas', so('dono'), async (req, res) => {
    const { de, ate } = validar(esquemas.periodo, req.query)
    const doSite = (await banco.query(
      `select total, desconto, pagamento, itens, to_char((historico->-1->>'em')::timestamptz at time zone $3, 'YYYY-MM-DD') as dia from pedidos
       where status = 'concluido' and entrega <> 'local'
         and ((historico->-1->>'em')::timestamptz at time zone $3)::date between $1::date and $2::date`, [de, ate, fuso])).rows
    const contas = (await banco.query(
      `select id, tipo, total, desconto, to_char(fechada_em at time zone $3, 'YYYY-MM-DD') as dia from comandas
       where status = 'fechada' and (fechada_em at time zone $3)::date between $1::date and $2::date`, [de, ate, fuso])).rows
    const ids = contas.map((l) => l.id)
    const itensLocais = (await banco.query("select itens from pedidos where comanda_id = any($1::uuid[]) and status <> 'cancelado'", [ids])).rows
    const pagos = (await banco.query('select forma, sum(valor)::int as valor from movimentos where comanda_id = any($1::uuid[]) group by forma', [ids])).rows

    const formas: Vendas['formas'] = { pix: 0, cartao: 0, dinheiro: 0 }
    for (const l of doSite) formas[l.pagamento as FormaPagamento] += l.total
    for (const l of pagos) formas[l.forma as FormaPagamento] += l.valor

    const produtos = new Map<string, Vendas['produtos'][number]>()
    for (const item of [...doSite, ...itensLocais].flatMap((l) => l.itens as ItemPedido[])) {
      if (item.cancelado) continue
      const p = produtos.get(item.nome) ?? { nome: item.nome, quantidade: 0, total: 0 }
      p.quantidade += item.quantidade
      p.total += item.quantidade * item.precoUnitario
      produtos.set(item.nome, p)
    }
    const somar = (linhas: Linha[]) => linhas.reduce((s, l) => s + l.total, 0)
    const canal = (nome: Vendas['canais'][number]['canal'], linhas: Linha[]) => ({ canal: nome, quantidade: linhas.length, total: somar(linhas) })
    const todas = [...doSite, ...contas]
    const dias = new Map<string, number>()
    for (const l of todas) dias.set(l.dia, (dias.get(l.dia) ?? 0) + l.total)

    const vendas: Vendas = {
      total: somar(todas), quantidade: todas.length, formas, descontos: todas.reduce((s, l) => s + l.desconto, 0),
      canais: [canal('delivery', doSite), canal('mesa', contas.filter((l) => l.tipo === 'mesa')), canal('balcao', contas.filter((l) => l.tipo === 'balcao'))],
      dias: [...dias].sort(([a], [b]) => a.localeCompare(b)).map(([dia, total]) => ({ dia, total })),
      produtos: [...produtos.values()].sort((a, b) => b.quantidade - a.quantidade || b.total - a.total).slice(0, 15),
    }
    res.json(vendas)
  })

  return r
}

