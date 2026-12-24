import { Router, type RequestHandler } from 'express'
import { randomUUID } from 'node:crypto'
import { proximoStatus } from '../../../comum/status.ts'
import type { StatusPedido } from '../../../comum/tipos.ts'
import type { Banco } from '../banco.ts'
import { lerCupons, paraPedido } from '../dados.ts'
import type { Eventos } from '../eventos.ts'
import { Recusa, senhaConfere, type Sessoes } from '../seguranca.ts'
import { esquemas, validar, validarId } from '../validacao.ts'

interface Partes { banco: Banco; sessoes: Sessoes; eventos: Eventos; limiteEntrada: RequestHandler }

export function rotasPainel({ banco, sessoes, eventos, limiteEntrada }: Partes) {
  const r = Router()

  r.post('/entrar', limiteEntrada, async (req, res) => {
    const { email, senha } = validar(esquemas.entrar, req.body)
    const { rows } = await banco.query("select * from usuarios where papel = 'dono' and email = $1", [email])
    if (!(await senhaConfere(senha, rows[0]?.senha_hash)) || !rows[0]) throw new Recusa(401, 'E-mail ou senha não conferem.')
    await sessoes.abrir(res, 'dono', rows[0].id)
    res.json(null)
  })

  r.post('/sair', async (req, res) => {
    await sessoes.fechar(req, res, 'dono')
    res.json(null)
  })

  // Daqui para baixo, só o dono.
  r.use(async (req, _res, next) => {
    await sessoes.exigir(req, 'dono')
    next()
  })

  r.get('/', async (_req, res) => {
    const [cupons, pedidos] = await Promise.all([
      lerCupons(banco),
      banco.query(`select * from pedidos where status in ('recebido', 'producao', 'saiu')
                   or numero > (select coalesce(max(numero), 0) - 200 from pedidos) order by numero desc`),
    ])
    res.json({ cupons, pedidos: pedidos.rows.map(paraPedido) })
  })

  async function mudarStatus(id: unknown, de: StatusPedido[], para: StatusPedido) {
    const { rows } = await banco.query(
      `update pedidos set status = $3, historico = historico || $4::jsonb
       where id = $1 and status = any($2::text[]) returning *`,
      [validarId(id, 'Pedido não encontrado.'), de, para, JSON.stringify([{ status: para, em: new Date().toISOString() }])])
    if (!rows[0]) throw new Recusa(409, 'Esse pedido já mudou de etapa. A lista foi atualizada.')
    eventos.pedidoMudou(rows[0].cliente_id)
    return paraPedido(rows[0])
  }

  r.post('/pedidos/:id/avancar', async (req, res) => {
    const { de } = validar(esquemas.avancar, req.body)
    res.json(await mudarStatus(req.params.id, [de], proximoStatus(de)!))
  })

  r.post('/pedidos/:id/cancelar', async (req, res) => {
    res.json(await mudarStatus(req.params.id, ['recebido', 'producao', 'saiu'], 'cancelado'))
  })

  r.put('/loja', async (req, res) => {
    await banco.query('update loja set dados = $1::jsonb', [JSON.stringify(validar(esquemas.loja, req.body))])
    eventos.lojaMudou()
    res.json(null)
  })

  r.put('/aberta', async (req, res) => {
    await banco.query('update loja set aberta = $1', [validar(esquemas.aberta, req.body).aberta])
    eventos.lojaMudou()
    res.json(null)
  })

  r.post('/produtos', async (req, res) => {
    const p = validar(esquemas.produto, req.body)
    const id = randomUUID()
    await banco.query('insert into produtos (id, nome, descricao, categoria, preco, foto, grupos) values ($1,$2,$3,$4,$5,$6,$7::jsonb)',
      [id, p.nome, p.descricao, p.categoria, p.preco, p.foto ?? null, JSON.stringify(p.grupos)])
    eventos.lojaMudou()
    res.status(201).json({ id })
  })

  const conferir = (linhas: unknown[]) => {
    if (linhas.length === 0) throw new Recusa(404, 'Esse produto não está mais no cardápio.')
  }

  r.put('/produtos/:id', async (req, res) => {
    const p = validar(esquemas.produto, req.body)
    conferir((await banco.query(
      'update produtos set nome = $2, descricao = $3, categoria = $4, preco = $5, foto = $6, grupos = $7::jsonb where id = $1 returning id',
      [req.params.id, p.nome, p.descricao, p.categoria, p.preco, p.foto ?? null, JSON.stringify(p.grupos)])).rows)
    eventos.lojaMudou()
    res.json(null)
  })

  r.patch('/produtos/:id', async (req, res) => {
    const m = validar(esquemas.mudancaProduto, req.body)
    conferir((await banco.query(
      'update produtos set preco = coalesce($2::int, preco), disponivel = coalesce($3::boolean, disponivel) where id = $1 returning id',
      [req.params.id, m.preco ?? null, m.disponivel ?? null])).rows)
    eventos.lojaMudou()
    res.json(null)
  })

  r.delete('/produtos/:id', async (req, res) => {
    conferir((await banco.query('delete from produtos where id = $1 returning id', [req.params.id])).rows)
    eventos.lojaMudou()
    res.json(null)
  })

  r.post('/grupos', async (req, res) => {
    const g = validar(esquemas.grupo, req.body)
    await banco.query('insert into grupos (id, nome, minimo, maximo, opcoes) values ($1,$2,$3,$4,$5::jsonb)',
      [randomUUID(), g.nome, g.minimo, g.maximo, JSON.stringify(g.opcoes)])
    eventos.lojaMudou()
    res.status(201).json(null)
  })

  r.put('/grupos/:id', async (req, res) => {
    const g = validar(esquemas.grupo, req.body)
    const { rows } = await banco.query('update grupos set nome = $2, minimo = $3, maximo = $4, opcoes = $5::jsonb where id = $1 returning id',
      [req.params.id, g.nome, g.minimo, g.maximo, JSON.stringify(g.opcoes)])
    if (!rows[0]) throw new Recusa(404, 'Esse grupo de opções não existe mais.')
    eventos.lojaMudou()
    res.json(null)
  })

  r.delete('/grupos/:id', async (req, res) => {
    await banco.transacao(async (c) => {
      await c.query('delete from grupos where id = $1', [req.params.id])
      await c.query('update produtos set grupos = grupos - $1::text', [req.params.id])
    })
    eventos.lojaMudou()
    res.json(null)
  })

  r.post('/cupons', async (req, res) => {
    const k = validar(esquemas.cupom, req.body)
    const { rows } = await banco.query(
      `insert into cupons (codigo, tipo, valor, minimo, so_primeiro_pedido, validade) values ($1,$2,$3,$4,$5,$6::date)
       on conflict do nothing returning codigo`,
      [k.codigo, k.tipo, k.valor, k.minimo, k.soPrimeiroPedido, k.validade ?? null])
    if (!rows[0]) throw new Recusa(409, 'Já existe um cupom com esse código.')
    res.status(201).json(null)
  })

  r.patch('/cupons/:codigo', async (req, res) => {
    const { ativo } = validar(esquemas.ativo, req.body)
    const { rows } = await banco.query('update cupons set ativo = $2 where codigo = $1 returning codigo', [req.params.codigo, ativo])
    if (!rows[0]) throw new Recusa(404, 'Cupom não encontrado.')
    res.json(null)
  })

  return r
}
