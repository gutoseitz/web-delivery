import { Router, type RequestHandler } from 'express'
import { montarPedido } from '../../../comum/pedido.ts'
import { hojeISO, recusaCupom } from '../../../comum/precos.ts'
import type { Banco } from '../banco.ts'
import { contarPedidos, lerCupom, lerGrupos, lerLoja, lerProdutos, paraCliente, paraPedido } from '../dados.ts'
import type { Eventos } from '../eventos.ts'
import { hashSenha, Recusa, senhaConfere, type Sessoes } from '../seguranca.ts'
import { esquemas, validar, validarId } from '../validacao.ts'

interface Partes { banco: Banco; sessoes: Sessoes; eventos: Eventos; fuso: string; limiteEntrada: RequestHandler; limitePedidos: RequestHandler }

export function rotasCliente({ banco, sessoes, eventos, fuso, limiteEntrada, limitePedidos }: Partes) {
  const r = Router()

  r.get('/loja', async (_req, res) => {
    const [loja, produtos, grupos] = await Promise.all([lerLoja(banco), lerProdutos(banco), lerGrupos(banco)])
    res.json({ ...loja, produtos, grupos })
  })

  r.get('/sessao', async (req, res) => {
    const [cliente, dono] = await Promise.all([sessoes.usuario(req, 'cliente'), sessoes.usuario(req, 'equipe')])
    res.json({ cliente: cliente ? paraCliente(cliente) : null, equipe: dono ? { nome: dono.nome, papel: dono.papel } : null })
  })

  r.post('/cadastro', limiteEntrada, async (req, res) => {
    const d = validar(esquemas.cadastro, req.body)
    const { rows } = await banco.query(
      `insert into usuarios (papel, nome, email, telefone, senha_hash) values ('cliente', $1, $2, $3, $4)
       on conflict do nothing returning *`,
      [d.nome, d.email, d.telefone, await hashSenha(d.senha)])
    if (!rows[0]) throw new Recusa(409, 'Já existe uma conta com esse e-mail. Tente entrar.')
    await sessoes.abrir(res, 'cliente', rows[0].id)
    res.status(201).json(paraCliente(rows[0]))
  })

  r.post('/entrar', limiteEntrada, async (req, res) => {
    const { email, senha } = validar(esquemas.entrar, req.body)
    const { rows } = await banco.query("select * from usuarios where papel = 'cliente' and email = $1", [email])
    if (!(await senhaConfere(senha, rows[0]?.senha_hash)) || !rows[0]) throw new Recusa(401, 'E-mail ou senha não conferem.')
    await sessoes.abrir(res, 'cliente', rows[0].id)
    res.json(paraCliente(rows[0]))
  })

  r.post('/sair', async (req, res) => {
    await sessoes.fechar(req, res, 'cliente')
    res.json(null)
  })

  r.post('/cupons/consultar', limitePedidos, async (req, res) => {
    const cliente = await sessoes.exigir(req, 'cliente')
    const { codigo, subtotal, entrega } = validar(esquemas.consultaCupom, req.body)
    const cupom = await lerCupom(banco, codigo)
    const recusa = recusaCupom(cupom, { subtotal, entrega, pedidosAnteriores: await contarPedidos(banco, cliente.id), hoje: hojeISO(new Date(), fuso) })
    if (recusa) throw new Recusa(422, recusa)
    res.json(cupom)
  })

  r.get('/pedidos', async (req, res) => {
    const cliente = await sessoes.exigir(req, 'cliente')
    const { rows } = await banco.query('select * from pedidos where cliente_id = $1 order by numero desc limit 100', [cliente.id])
    res.json(rows.map(paraPedido))
  })

  r.post('/pedidos', limitePedidos, async (req, res) => {
    const { id: clienteId } = await sessoes.exigir(req, 'cliente')
    const novo = validar(esquemas.pedido, req.body)
    const endereco = novo.entrega === 'entrega' ? JSON.stringify(novo.endereco) : null

    const pedido = await banco.transacao(async (c) => {
      // Trava o cliente: dois envios ao mesmo tempo não usam duas vezes o cupom de primeiro pedido.
      const cliente = (await c.query('select * from usuarios where id = $1 for update', [clienteId])).rows[0]
      const { loja, aberta } = await lerLoja(c)
      const montado = montarPedido(novo, {
        loja, aberta,
        produtos: await lerProdutos(c),
        grupos: await lerGrupos(c),
        cupom: novo.codigoCupom ? await lerCupom(c, novo.codigoCupom) : undefined,
        pedidosAnteriores: await contarPedidos(c, clienteId),
        hoje: hojeISO(new Date(), fuso),
      })
      if (!montado.ok) throw new Recusa(422, montado.erro)
      const p = montado.valor
      if (endereco) await c.query('update usuarios set endereco = $2::jsonb where id = $1', [clienteId, endereco])
      // Um pedido por vez pega o número, para a sequência não repetir nem pular.
      await c.query('select 1 from loja for update')
      return (await c.query(
        `insert into pedidos (numero, cliente_id, cliente_nome, cliente_telefone, itens, entrega, endereco, pagamento, troco_para,
           cupom, subtotal, frete, desconto, total, historico)
         values ((select coalesce(max(numero), 100) + 1 from pedidos), $1,$2,$3,$4::jsonb,$5,$6::jsonb,$7,$8,$9,$10,$11,$12,$13,$14::jsonb) returning *`,
        [clienteId, cliente.nome, cliente.telefone, JSON.stringify(p.itens), novo.entrega, endereco, novo.pagamento,
          novo.pagamento === 'dinheiro' ? (novo.trocoPara ?? null) : null, novo.codigoCupom ?? null,
          p.subtotal, p.frete, p.desconto, p.total, JSON.stringify([{ status: 'recebido', em: new Date().toISOString() }])])).rows[0]
    })
    eventos.pedidoMudou(clienteId)
    res.status(201).json(paraPedido(pedido))
  })

  r.post('/pedidos/:id/cancelar', async (req, res) => {
    const cliente = await sessoes.exigir(req, 'cliente')
    const id = validarId(req.params.id, 'Pedido não encontrado.')
    const { rows } = await banco.query(
      `update pedidos set status = 'cancelado', historico = historico || $3::jsonb
       where id = $1 and cliente_id = $2 and status = 'recebido' returning *`,
      [id, cliente.id, JSON.stringify([{ status: 'cancelado', em: new Date().toISOString() }])])
    if (!rows[0]) throw new Recusa(409, 'Esse pedido não pode mais ser cancelado por aqui. Fale com a loja.')
    eventos.pedidoMudou(cliente.id)
    res.json(paraPedido(rows[0]))
  })

  r.get('/eventos', async (req, res) => {
    const [cliente, dono] = await Promise.all([sessoes.usuario(req, 'cliente'), sessoes.usuario(req, 'equipe')])
    if (!cliente && !dono) throw new Recusa(401, 'Entre na sua conta para continuar.')
    eventos.ouvir({ res, clienteId: cliente?.id, equipe: !!dono })
  })

  return r
}
