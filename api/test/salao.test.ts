import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'
import type { Comanda } from '../../comum/tipos.ts'
import { criarApp } from '../src/app.ts'
import { abrirEmbutido, abrirPostgres, migrar, type Banco } from '../src/banco.ts'
import { definirDono } from '../src/seguranca.ts'

let banco: Banco
let base: string
let encerrar: () => void

type Nav = (metodo: string, caminho: string, corpo?: unknown) => Promise<{ status: number; corpo: any }>
function navegador(): Nav {
  const cookies = new Map<string, string>()
  return async (metodo, caminho, corpo) => {
    const res = await fetch(base + caminho, {
      method: metodo, body: corpo === undefined ? undefined : JSON.stringify(corpo),
      headers: { 'content-type': 'application/json', cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; ') },
    })
    for (const c of res.headers.getSetCookie()) {
      const [par] = c.split(';')
      cookies.set(par.slice(0, par.indexOf('=')), par.slice(par.indexOf('=') + 1))
    }
    return { status: res.status, corpo: await res.json() }
  }
}

const SENHA = 'senha-de-teste-1'
async function entrar(email: string): Promise<Nav> {
  const nav = navegador()
  assert.equal((await nav('POST', '/painel/entrar', { email, senha: SENHA })).status, 200)
  return nav
}
let dono: Nav, caixa: Nav, garcom: Nav

const item = (produtoId: string, extra = {}) => ({ id: 'x', produtoId, quantidade: 1, semIngredientes: [], adicionais: [], observacao: '', ...extra })
const mesaId = async (nome: string) => (await dono('GET', '/painel/salao')).corpo.mesas.find((m: { nome: string }) => m.nome === nome).id
const conta = async (id: string): Promise<Comanda | undefined> => (await dono('GET', '/painel/salao')).corpo.comandas.find((c: Comanda) => c.id === id)
async function lancar(nav: Nav, destino: object, produto = 'refri', total = 750, extra = {}) {
  const r = await nav('POST', '/painel/salao/lancar', { destino, itens: [item(produto, extra)], totalEsperado: total })
  assert.equal(r.status, 201, JSON.stringify(r.corpo))
  return r.corpo.comandaId as string
}

before(async () => {
  const { TESTE_DATABASE_URL_SALAO: url } = process.env
  banco = url ? await abrirPostgres(url) : await abrirEmbutido()
  await migrar(banco)
  await definirDono(banco, 'dono@exemplo.test', SENHA)
  const { app, eventos } = criarApp({ banco, limites: { entrada: 1000, pedidos: 1000 } })
  const s = app.listen(0)
  await new Promise((ok) => s.once('listening', ok))
  base = `http://localhost:${(s.address() as AddressInfo).port}/api`
  encerrar = () => { eventos.encerrar(); s.close(); s.closeAllConnections() }
  dono = await entrar('dono@exemplo.test')
  for (const [nome, papel] of [['Carla', 'caixa'], ['Gil', 'garcom']])
    assert.equal((await dono('POST', '/painel/equipe', { nome, papel, email: `${nome}@exemplo.test`, senha: SENHA })).status, 201)
  caixa = await entrar('carla@exemplo.test')
  garcom = await entrar('gil@exemplo.test')
})
after(async () => { encerrar(); await banco.fechar() })

test('cada papel só faz o que lhe cabe', async () => {
  const soDono = [['POST', '/painel/produtos'], ['PUT', '/painel/loja'], ['POST', '/painel/cupons'], ['GET', '/painel/equipe'], ['POST', '/painel/equipe'],
    ['GET', '/painel/vendas?de=2026-01-01&ate=2026-01-02'], ['POST', '/painel/salao/mesas'], ['POST', '/painel/grupos']]
  const soCaixa = [['GET', '/painel/caixa'], ['GET', '/painel/salao/historico?de=2026-01-01&ate=2026-01-02'], ['POST', '/painel/caixa/abrir'], ['POST', '/painel/caixa/fechar'], ['POST', '/painel/caixa/movimentos'],
    ['PUT', '/painel/aberta'], ['POST', '/painel/pedidos/x/cancelar'], ['POST', '/painel/salao/comandas/x/pagamentos'], ['PATCH', '/painel/salao/comandas/x'], ['POST', '/painel/salao/pedidos/x/itens/0/cancelar']]
  const chamar = (nav: Nav, [m, c]: string[]) => nav(m, c, m === 'GET' ? undefined : {})
  for (const r of soDono) assert.equal((await chamar(caixa, r)).status, 403, `caixa ${r}`)
  for (const r of [...soDono, ...soCaixa]) assert.equal((await chamar(garcom, r)).status, 403, `garçom ${r}`)
  for (const r of [...soDono, ...soCaixa, ['GET', '/painel/salao'], ['POST', '/painel/salao/lancar']]) assert.equal((await chamar(navegador(), r)).status, 401, `visitante ${r}`)
})

test('mesa do primeiro pedido ao pagamento dividido', async () => {
  const mesa = await mesaId('Mesa 1')
  const id = await lancar(garcom, { mesaId: mesa }, 'fogueira', 3490, { escolhas: { ponto: ['ao-ponto'] } })
  assert.equal(await lancar(garcom, { mesaId: mesa }), id, 'o segundo envio entra na mesma conta')
  let c = (await conta(id))!
  assert.deepEqual([c.subtotal, c.taxa, c.total, c.pedidos.length], [4240, 424, 4664, 2])
  assert.equal(c.pedidos[0].clienteNome, 'Mesa 1')

  assert.match((await caixa('POST', `/painel/salao/comandas/${id}/pagamentos`, { forma: 'pix', valor: 1000 })).corpo.erro, /Abra o caixa/)
  assert.equal((await caixa('POST', '/painel/caixa/abrir', { fundo: 10000 })).status, 201)
  assert.equal((await dono('POST', '/painel/caixa/abrir', { fundo: 0 })).status, 409)

  assert.equal((await caixa('POST', `/painel/salao/comandas/${id}/pagamentos`, { forma: 'pix', valor: 2332 })).corpo.restante, 2332)
  assert.equal((await caixa('POST', `/painel/salao/comandas/${id}/pagamentos`, { forma: 'pix', valor: 2333 })).status, 422)
  // Dois toques no botão: só um pagamento entra.
  const rs = await Promise.all([1, 2].map(() => caixa('POST', `/painel/salao/comandas/${id}/pagamentos`, { forma: 'dinheiro', valor: 2332 })))
  assert.deepEqual(rs.map((r) => r.status).sort(), [201, 409])
  c = (await conta(id))!
  assert.equal(c, undefined, 'conta quitada libera a mesa')
  assert.notEqual(await lancar(garcom, { mesaId: mesa }), id)
})

test('dois garçons abrindo a mesma mesa caem na mesma conta', async () => {
  const mesa = await mesaId('Mesa 2')
  const [a, b] = await Promise.all([lancar(garcom, { mesaId: mesa }), lancar(caixa, { mesaId: mesa })])
  assert.equal(a, b)
  assert.equal((await conta(a))!.pedidos.length, 2)
})

test('desconto, taxa recusada, item cancelado e cortesia', async () => {
  const id = await lancar(garcom, { mesaId: await mesaId('Mesa 3') }, 'refri', 1500, { quantidade: 2 })
  await lancar(garcom, { comandaId: id }, 'brownie', 1490)
  assert.equal((await caixa('PATCH', `/painel/salao/comandas/${id}`, { taxaPercentual: 0, desconto: 90 })).status, 200)
  let c = (await conta(id))!
  assert.equal(c.total, 2900)
  assert.equal((await caixa('PATCH', `/painel/salao/comandas/${id}`, { desconto: 9999 })).status, 422)
  await caixa('POST', `/painel/salao/comandas/${id}/pagamentos`, { forma: 'cartao', valor: 2000 })
  const brownie = c.pedidos[1]
  assert.equal((await caixa('POST', `/painel/salao/pedidos/${brownie.id}/itens/0/cancelar`)).status, 409, 'já pagou mais do que sobraria')
  assert.equal((await caixa('POST', `/painel/pedidos/${brownie.id}/cancelar`)).status, 409)

  const outra = await lancar(garcom, { mesaId: await mesaId('Mesa 4') })
  c = (await conta(outra))!
  assert.equal((await caixa('POST', `/painel/salao/pedidos/${c.pedidos[0].id}/itens/0/cancelar`)).status, 200)
  assert.equal(await conta(outra), undefined, 'conta sem nada libera a mesa')

  const cortesia = await lancar(garcom, { balcao: 'Aniversário' })
  await caixa('PATCH', `/painel/salao/comandas/${cortesia}`, { desconto: 750 })
  assert.equal((await banco.query('select status, total from comandas where id = $1', [cortesia])).rows[0].status, 'fechada')
})

test('desconto percentual acompanha a conta e vale até o fechamento', async () => {
  const id = await lancar(garcom, { mesaId: await mesaId('Mesa 7') }, 'brownie', 1490)
  assert.equal((await garcom('PATCH', `/painel/salao/comandas/${id}`, { descontoPercentual: 10 })).status, 403)
  assert.equal((await caixa('PATCH', `/painel/salao/comandas/${id}`, { descontoPercentual: 101 })).status, 400)
  assert.equal((await caixa('PATCH', `/painel/salao/comandas/${id}`, { descontoPercentual: 10, desconto: 100 })).status, 400)
  await caixa('PATCH', `/painel/salao/comandas/${id}`, { descontoPercentual: 10 })
  let c = (await conta(id))!
  assert.deepEqual([c.desconto, c.taxa, c.total], [149, 134, 1475])
  await lancar(garcom, { comandaId: id })
  c = (await conta(id))!
  assert.deepEqual([c.subtotal, c.desconto, c.descontoPercentual], [2240, 224, 10], 'item novo também ganha o desconto')
  await caixa('PATCH', `/painel/salao/comandas/${id}`, { taxaPercentual: 0 })
  assert.equal((await conta(id))!.total, 2016, 'mexer na taxa não desfaz o desconto')
  await caixa('PATCH', `/painel/salao/comandas/${id}`, { desconto: 240 })
  c = (await conta(id))!
  assert.deepEqual([c.desconto, c.descontoPercentual, c.total], [240, 0, 2000], 'desconto em reais troca o percentual')
})

test('garçom só serve o que está pronto; trocar de mesa leva a conta', async () => {
  const id = await lancar(garcom, { mesaId: await mesaId('Mesa 5') })
  const p = (await conta(id))!.pedidos[0]
  assert.equal((await garcom('POST', `/painel/pedidos/${p.id}/avancar`, { de: 'recebido' })).status, 403)
  await caixa('POST', `/painel/pedidos/${p.id}/avancar`, { de: 'recebido' })
  await caixa('POST', `/painel/pedidos/${p.id}/avancar`, { de: 'producao' })
  assert.equal((await garcom('POST', `/painel/pedidos/${p.id}/avancar`, { de: 'saiu' })).corpo.status, 'concluido')

  assert.equal((await garcom('POST', `/painel/salao/comandas/${id}/mover`, { mesaId: await mesaId('Mesa 2') })).status, 409)
  assert.equal((await garcom('POST', `/painel/salao/comandas/${id}/mover`, { mesaId: await mesaId('Mesa 6') })).status, 200)
  assert.equal((await conta(id))!.nome, 'Mesa 6')
  assert.equal((await dono('DELETE', `/painel/salao/mesas/${await mesaId('Mesa 6')}`)).status, 409)
  assert.equal((await dono('DELETE', `/painel/salao/mesas/${await mesaId('Mesa 5')}`)).status, 200)
})

test('garçom não vê pedidos do site, e o site concluído entra no caixa e nas vendas', async () => {
  const cliente = navegador()
  await cliente('POST', '/cadastro', { nome: 'Ana', email: 'ana@exemplo.test', telefone: '67999990000', senha: SENHA })
  const { corpo: p } = await cliente('POST', '/pedidos', { itens: [item('fagulha')], entrega: 'retirada', pagamento: 'dinheiro', totalEsperado: 2490 })
  assert.ok((await garcom('GET', '/painel')).corpo.pedidos.every((x: { entrega: string }) => x.entrega === 'local'))
  assert.deepEqual((await garcom('GET', '/painel')).corpo.cupons, [])
  for (const de of ['recebido', 'producao']) await caixa('POST', `/painel/pedidos/${p.id}/avancar`, { de })
  assert.equal((await garcom('POST', `/painel/pedidos/${p.id}/avancar`, { de: 'saiu' })).status, 409)
  await caixa('POST', `/painel/pedidos/${p.id}/avancar`, { de: 'saiu' })

  await caixa('POST', '/painel/caixa/movimentos', { tipo: 'sangria', valor: 5000, descricao: 'Fornecedor' })
  assert.equal((await caixa('POST', '/painel/caixa/movimentos', { tipo: 'sangria', valor: 999999, descricao: 'x' })).status, 422)
  await caixa('POST', '/painel/caixa/movimentos', { tipo: 'suprimento', valor: 1000, descricao: 'Troco' })
  const { aberto } = (await caixa('GET', '/painel/caixa')).corpo
  assert.equal(aberto.esperado, 10000 + 2332 + 2490 - 5000 + 1000)
  await caixa('POST', '/painel/caixa/fechar', { contado: aberto.esperado - 100 })
  const depois = (await caixa('GET', '/painel/caixa')).corpo
  assert.equal(depois.aberto, null)
  assert.equal(depois.anteriores[0].contado - depois.anteriores[0].esperado, -100)

  const { corpo: v } = await dono('GET', '/painel/vendas?de=2020-01-01&ate=2099-01-01')
  assert.deepEqual(v.canais.map((c: { canal: string; total: number }) => [c.canal, c.total]), [['delivery', 2490], ['mesa', 4664], ['balcao', 0]])
  assert.deepEqual(v.formas, { pix: 2332, cartao: 0, dinheiro: 2332 + 2490 })
  assert.equal(v.total, 7154)
  assert.equal(v.descontos, 750, 'cortesia do balcão')
})

test('histórico guarda as contas encerradas com itens, valores e pagamentos', async () => {
  const buscar = async (nav: Nav, de = '2020-01-01', ate = '2099-01-01') => (await nav('GET', `/painel/salao/historico?de=${de}&ate=${ate}`)).corpo
  const { contas, incompleto } = await buscar(caixa)
  assert.equal(incompleto, false)
  assert.ok(contas.every((c: { fechadaEm: string }, i: number) => i === 0 || contas[i - 1].fechadaEm >= c.fechadaEm), 'mais recente primeiro')

  const paga = contas.find((c: { total: number }) => c.total === 4664)
  assert.deepEqual([paga.nome, paga.tipo, paga.situacao, paga.abertaPor, paga.taxa, paga.pago, paga.restante], ['Mesa 1', 'mesa', 'fechada', 'Gil', 424, 4664, 0])
  assert.deepEqual(paga.pagamentos.map((m: { forma: string; valor: number; por: string }) => [m.forma, m.valor, m.por]), [['pix', 2332, 'Carla'], ['dinheiro', 2332, 'Carla']])
  assert.deepEqual(paga.pedidos.flatMap((p: { itens: { nome: string }[] }) => p.itens.map((i) => i.nome)), ['Fogueira', 'Refrigerante lata'])

  const vazia = contas.find((c: { situacao: string }) => c.situacao === 'cancelada')
  assert.deepEqual([vazia.nome, vazia.total], ['Mesa 4', 0])
  const cortesia = contas.find((c: { nome: string }) => c.nome === 'Aniversário')
  assert.deepEqual([cortesia.tipo, cortesia.situacao, cortesia.desconto, cortesia.total], ['balcao', 'fechada', 750, 0])

  const abertas = (await dono('GET', '/painel/salao')).corpo.comandas.map((c: Comanda) => c.id)
  assert.ok(contas.every((c: Comanda) => !abertas.includes(c.id)), 'conta aberta não aparece')
  assert.deepEqual((await buscar(dono, '2020-01-01', '2020-01-02')).contas, [])
  assert.equal((await dono('GET', '/painel/salao/historico?de=2026-02-01&ate=2026-01-01')).status, 400)
})

test('módulos desligados e pessoa desativada', async () => {
  const { loja } = (await dono('GET', '/loja')).corpo
  await dono('PUT', '/painel/loja', { ...loja, modulos: { delivery: false, salao: false } })
  assert.equal((await garcom('POST', '/painel/salao/lancar', { destino: { balcao: '' }, itens: [item('refri')], totalEsperado: 750 })).status, 422)
  const cliente = navegador()
  await cliente('POST', '/cadastro', { nome: 'Eva', email: 'eva@exemplo.test', telefone: '67999990000', senha: SENHA })
  assert.match((await cliente('POST', '/pedidos', { itens: [item('fagulha')], entrega: 'retirada', pagamento: 'pix', totalEsperado: 2490 })).corpo.erro, /pelo site/)
  assert.equal((await cliente('POST', '/pedidos', { itens: [item('fagulha')], entrega: 'local', pagamento: 'pix', totalEsperado: 2490 })).status, 400, 'cliente não lança consumo local')
  await dono('PUT', '/painel/loja', { ...loja, modulos: { delivery: true, salao: true } })

  const gil = (await dono('GET', '/painel/equipe')).corpo.find((f: { nome: string }) => f.nome === 'Gil')
  await dono('PATCH', `/painel/equipe/${gil.id}`, { ativo: false })
  assert.equal((await garcom('GET', '/painel/salao')).status, 401)
  assert.equal((await navegador()('POST', '/painel/entrar', { email: 'gil@exemplo.test', senha: SENHA })).status, 401)
})
