import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'
import { criarApp } from '../src/app.ts'
import { abrirEmbutido, abrirPostgres, migrar, type Banco } from '../src/banco.ts'
import { definirDono } from '../src/seguranca.ts'

let banco: Banco
let base: string
let encerrar: () => void
const SENHA_DONO = 'senha-do-dono-teste'

/** Um navegador: guarda os cookies entre as chamadas. */
function navegador(origem = '') {
  const cookies = new Map<string, string>()
  return async (metodo: string, caminho: string, corpo?: unknown) => {
    const res = await fetch(base + caminho, {
      method: metodo,
      headers: {
        'content-type': 'application/json',
        cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; '),
        ...(origem && { origin: origem }),
      },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
    for (const c of res.headers.getSetCookie()) {
      const [par] = c.split(';')
      cookies.set(par.slice(0, par.indexOf('=')), par.slice(par.indexOf('=') + 1))
    }
    return { status: res.status, corpo: (await res.json()) as any, cookies: res.headers.getSetCookie() }
  }
}

let n = 0
async function novoCliente() {
  const nav = navegador()
  const r = await nav('POST', '/cadastro', { nome: 'Ana', email: `ana${++n}@exemplo.test`, telefone: '(67) 99999-0000', senha: 'senha-de-teste' })
  assert.equal(r.status, 201)
  return nav
}
async function dono() {
  const nav = navegador()
  assert.equal((await nav('POST', '/painel/entrar', { email: 'dono@exemplo.test', senha: SENHA_DONO })).status, 200)
  return nav
}
const item = (produtoId: string, extra = {}) => ({ id: 'x', produtoId, quantidade: 1, semIngredientes: [], adicionais: [], observacao: '', ...extra })
const pedido = (totalEsperado: number, extra = {}) => ({ itens: [item('fagulha')], entrega: 'retirada', pagamento: 'pix', totalEsperado, ...extra })

before(async () => {
  // No GitHub os testes rodam em um PostgreSQL de verdade; aqui, no embutido.
  const { TESTE_DATABASE_URL } = process.env
  banco = TESTE_DATABASE_URL ? await abrirPostgres(TESTE_DATABASE_URL) : await abrirEmbutido()
  await migrar(banco)
  await migrar(banco) // subir de novo não repete migração nem cardápio
  await definirDono(banco, 'dono@exemplo.test', SENHA_DONO)
  const { app, eventos } = criarApp({ banco, limites: { entrada: 1000, pedidos: 1000 } })
  const s = app.listen(0)
  await new Promise((ok) => s.once('listening', ok))
  base = `http://localhost:${(s.address() as AddressInfo).port}/api`
  encerrar = () => { eventos.encerrar(); s.close(); s.closeAllConnections() }
})
after(async () => { encerrar(); await banco.fechar() })

test('loja pública traz o cardápio, sem cupons', async () => {
  const { corpo } = await navegador()('GET', '/loja')
  assert.equal(corpo.produtos.length, 12)
  assert.equal(corpo.produtos[0].id, 'fagulha')
  assert.equal(corpo.cupons, undefined)
})

test('cadastro, sessão, saída e login', async () => {
  const nav = navegador()
  const dados = { nome: 'Bia', email: 'Bia@Exemplo.test', telefone: '67999990000', senha: 'senha-de-teste' }
  const criado = await nav('POST', '/cadastro', dados)
  assert.equal(criado.corpo.email, 'bia@exemplo.test')
  assert.equal(criado.corpo.senha_hash, undefined)
  assert.match(criado.cookies[0], /HttpOnly/)
  assert.equal((await nav('GET', '/sessao')).corpo.cliente.nome, 'Bia')
  assert.equal((await navegador()('POST', '/cadastro', dados)).status, 409)
  await nav('POST', '/sair')
  assert.equal((await nav('GET', '/sessao')).corpo.cliente, null)
  assert.equal((await nav('POST', '/entrar', { email: dados.email, senha: 'errada' })).status, 401)
  assert.equal((await nav('POST', '/entrar', { email: 'ninguem@exemplo.test', senha: 'errada' })).status, 401)
  assert.equal((await nav('POST', '/entrar', { email: dados.email, senha: dados.senha })).status, 200)
})

test('o servidor calcula os valores e recusa total adulterado', async () => {
  const nav = await novoCliente()
  const itens = [item('labareda', { quantidade: 2, semIngredientes: ['cebola'], adicionais: ['mais-ovo'] })]
  const endereco = { rua: 'Rua A', numero: '1', bairro: 'Centro', complemento: '' }
  const falso = await nav('POST', '/pedidos', pedido(100, { itens }))
  assert.equal(falso.status, 422)
  assert.match(falso.corpo.erro, /R\$\s80,80/)
  const total = 8080 + 790 - 808
  const ok = await nav('POST', '/pedidos', pedido(total, { itens, entrega: 'entrega', endereco, codigoCupom: 'quero10' }))
  assert.equal(ok.status, 201)
  assert.equal(ok.corpo.total, total)
  assert.deepEqual(ok.corpo.itens[0].sem, ['Cebola roxa'])
  assert.ok(ok.corpo.numero >= 101)
  assert.deepEqual((await nav('GET', '/sessao')).corpo.cliente.endereco, endereco)
})

test('recusa opção que o produto não tem, entrega sem endereço e quantidade inválida', async () => {
  const nav = await novoCliente()
  assert.equal((await nav('POST', '/pedidos', pedido(2490, { itens: [item('fagulha', { semIngredientes: ['smash'] })] }))).status, 422)
  assert.equal((await nav('POST', '/pedidos', pedido(3280, { entrega: 'entrega' }))).status, 400)
  assert.equal((await nav('POST', '/pedidos', pedido(0, { itens: [item('fagulha', { quantidade: -1 })] }))).status, 400)
})

test('cupom de primeiro pedido vale uma vez, mesmo com envios simultâneos', async () => {
  const nav = await novoCliente()
  const corpo = pedido(7470 - 1500, { itens: [item('fagulha', { quantidade: 3 })], codigoCupom: 'CHEGUEI' })
  const rs = await Promise.all([nav('POST', '/pedidos', corpo), nav('POST', '/pedidos', corpo)])
  assert.deepEqual(rs.map((r) => r.status).sort(), [201, 422])
  const consulta = await nav('POST', '/cupons/consultar', { codigo: 'CHEGUEI', subtotal: 9000, entrega: 'retirada' })
  assert.match(consulta.corpo.erro, /primeiro pedido/)
})

test('um cliente não vê nem cancela o pedido de outro', async () => {
  const [ana, eva] = [await novoCliente(), await novoCliente()]
  const { corpo } = await ana('POST', '/pedidos', pedido(2490))
  assert.deepEqual((await eva('GET', '/pedidos')).corpo, [])
  assert.equal((await eva('POST', `/pedidos/${corpo.id}/cancelar`)).status, 409)
  assert.equal((await ana('POST', `/pedidos/${corpo.id}/cancelar`)).corpo.status, 'cancelado')
})

test('todo o painel exige o dono', async () => {
  const cliente = await novoCliente()
  const rotas = [['GET', ''], ['PUT', '/loja'], ['PUT', '/aberta'], ['POST', '/produtos'], ['PUT', '/produtos/fagulha'], ['PATCH', '/produtos/fagulha'],
    ['DELETE', '/produtos/fagulha'], ['POST', '/cupons'], ['PATCH', '/cupons/QUERO10'], ['POST', '/grupos'], ['PUT', '/grupos/ponto'], ['DELETE', '/grupos/ponto'], ['POST', '/pedidos/x/avancar'], ['POST', '/pedidos/x/cancelar']]
  for (const [m, c] of rotas) assert.equal((await cliente(m, `/painel${c}`, m === 'GET' ? undefined : {})).status, 401, `${m} ${c}`)
})

test('dono avança o pedido uma etapa por vez e o cliente acompanha', async () => {
  const [cliente, chefe] = [await novoCliente(), await dono()]
  const { corpo: p } = await cliente('POST', '/pedidos', pedido(2490))
  const avancos = await Promise.all([1, 2].map(() => chefe('POST', `/painel/pedidos/${p.id}/avancar`, { de: 'recebido' })))
  assert.deepEqual(avancos.map((r) => r.status).sort(), [200, 409])
  assert.equal((await cliente('GET', '/pedidos')).corpo[0].status, 'producao')
  assert.equal((await cliente('POST', `/pedidos/${p.id}/cancelar`)).status, 409)
  await chefe('POST', `/painel/pedidos/${p.id}/avancar`, { de: 'producao' })
  const fim = await chefe('POST', `/painel/pedidos/${p.id}/avancar`, { de: 'saiu' })
  assert.deepEqual(fim.corpo.historico.map((h: { status: string }) => h.status), ['recebido', 'producao', 'saiu', 'concluido'])
  assert.equal((await chefe('POST', `/painel/pedidos/${p.id}/cancelar`)).status, 409)
})

test('dono cuida do cardápio, dos cupons e da loja', async () => {
  const [cliente, chefe] = [await novoCliente(), await dono()]
  const novo = { nome: 'Pizza', descricao: 'Queijo', categoria: 'burgers', preco: 5000 }
  const { corpo: { id } } = await chefe('POST', '/painel/produtos', novo)
  assert.equal((await chefe('PUT', `/painel/produtos/${id}`, { ...novo, preco: 5500 })).status, 200)
  assert.equal((await cliente('POST', '/pedidos', pedido(5000, { itens: [item(id)] }))).status, 422)
  await chefe('PATCH', `/painel/produtos/${id}`, { disponivel: false })
  assert.match((await cliente('POST', '/pedidos', pedido(5500, { itens: [item(id)] }))).corpo.erro, /acabou/)
  await chefe('DELETE', `/painel/produtos/${id}`)
  assert.match((await cliente('POST', '/pedidos', pedido(5500, { itens: [item(id)] }))).corpo.erro, /saiu do cardápio/)
  assert.equal((await chefe('POST', '/painel/produtos', { ...novo, foto: 'javascript:alert(1)' })).status, 400)

  const cupom = { codigo: 'velho', tipo: 'percentual', valor: 10, minimo: 0, soPrimeiroPedido: false, validade: '2020-01-31' }
  assert.equal((await chefe('POST', '/painel/cupons', cupom)).status, 201)
  assert.equal((await chefe('POST', '/painel/cupons', cupom)).status, 409)
  assert.equal((await chefe('GET', '/painel')).corpo.cupons.find((c: { codigo: string }) => c.codigo === 'VELHO').validade, '2020-01-31')
  assert.match((await cliente('POST', '/cupons/consultar', { codigo: 'velho', subtotal: 9000, entrega: 'retirada' })).corpo.erro, /venceu/)

  await chefe('PUT', '/painel/aberta', { aberta: false })
  assert.match((await cliente('POST', '/pedidos', pedido(2490))).corpo.erro, /fechada/)
  await chefe('PUT', '/painel/aberta', { aberta: true })
})

test('ponto obrigatório, limite de molhos e acompanhamento pago', async () => {
  const [cliente, chefe] = [await novoCliente(), await dono()]
  const pedir = (total: number, escolhas: object, produto = 'fogueira') => cliente('POST', '/pedidos', pedido(total, { itens: [item(produto, { escolhas })] }))
  assert.match((await pedir(3490, {})).corpo.erro, /Falta escolher ponto da carne/)
  assert.match((await pedir(3490, { ponto: ['mal', 'bem'] })).corpo.erro, /aceita até 1/)
  assert.match((await pedir(3490, { ponto: ['ao-ponto', 'ao-ponto'] })).corpo.erro, /mudaram/)
  assert.match((await pedir(2490, { ponto: ['mal'] }, 'fagulha')).corpo.erro, /mudaram/)
  assert.match((await pedir(3490, { ponto: ['mal'], molhos: ['maionese', 'barbecue', 'pimenta'] })).corpo.erro, /aceita até 2/)
  assert.equal((await pedir(3490, { ponto: ['mal'], acompanhamento: ['batata-p'] })).status, 422, 'não aceita sem cobrar o acompanhamento')
  const ok = await pedir(3490 + 990, { ponto: ['ao-ponto'], molhos: ['barbecue'], acompanhamento: ['batata-p'] })
  assert.equal(ok.status, 201)
  assert.deepEqual(ok.corpo.itens[0].escolhas, [
    { grupo: 'Ponto da carne', opcoes: ['Ao ponto'] }, { grupo: 'Molhos', opcoes: ['Barbecue'] }, { grupo: 'Acompanhamentos', opcoes: ['Batata pequena'] },
  ])

  const borda = { nome: 'Borda', minimo: 1, maximo: 1, opcoes: [{ id: 'a', nome: 'Catupiry', preco: 800 }] }
  assert.equal((await chefe('POST', '/painel/grupos', { ...borda, minimo: 2 })).status, 400)
  assert.equal((await chefe('POST', '/painel/grupos', borda)).status, 201)
  const { id } = (await cliente('GET', '/loja')).corpo.grupos.at(-1)
  const pizza = { nome: 'Pizza', descricao: 'Queijo', categoria: 'burgers', preco: 5000, grupos: [id] }
  const { corpo: { id: pizzaId } } = await chefe('POST', '/painel/produtos', pizza)
  assert.equal((await pedir(5800, { [id]: ['a'] }, pizzaId)).status, 201)
  await chefe('DELETE', `/painel/grupos/${id}`)
  assert.equal((await pedir(5000, {}, pizzaId)).status, 201)
  await chefe('DELETE', `/painel/produtos/${pizzaId}`)
})

test('loja publicada antes das opções recebe os grupos na atualização', async () => {
  const antiga = await abrirEmbutido()
  await migrar(antiga)
  // Volta ao estado anterior: sem a segunda migração, com preço já mudado pelo dono.
  await antiga.executar("drop table grupos; alter table produtos drop column grupos; delete from migracoes where nome like '002%'; update produtos set preco = 9900 where id = 'fogueira'")
  await migrar(antiga)
  const { rows } = await antiga.query("select preco, grupos from produtos where id = 'fogueira'")
  assert.deepEqual(rows[0], { preco: 9900, grupos: ['ponto', 'molhos', 'acompanhamento'] })
  assert.equal((await antiga.query('select 1 from grupos')).rows.length, 3)
  await antiga.fechar()
})

test('pedidos simultâneos recebem números seguidos', async () => {
  const clientes = await Promise.all([novoCliente(), novoCliente(), novoCliente()])
  const rs = await Promise.all(clientes.map((c) => c('POST', '/pedidos', pedido(2490))))
  const numeros = rs.map((r) => r.corpo.numero).sort((a, b) => a - b)
  assert.deepEqual(numeros, [numeros[0], numeros[0] + 1, numeros[0] + 2])
})

test('outro site não age em nome de quem está logado', async () => {
  assert.equal((await navegador('https://malicioso.test')('POST', '/sair')).status, 403)
  assert.equal((await navegador(new URL(base).origin)('POST', '/sair')).status, 200)
})

test('trava tentativas de senha repetidas', async () => {
  const { app, eventos } = criarApp({ banco, limites: { entrada: 3, pedidos: 10 } })
  const s = app.listen(0)
  await new Promise((ok) => s.once('listening', ok))
  const tentar = () => fetch(`http://localhost:${(s.address() as AddressInfo).port}/api/painel/entrar`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'dono@exemplo.test', senha: 'x' }),
  }).then((r) => r.status)
  const status = [await tentar(), await tentar(), await tentar(), await tentar()]
  eventos.encerrar(); s.close(); s.closeAllConnections()
  assert.deepEqual(status, [401, 401, 401, 429])
})

test('o cliente recebe o aviso quando o pedido muda', async () => {
  const [nav, chefe] = [navegador(), await dono()]
  const cad = await nav('POST', '/cadastro', { nome: 'Léo', email: 'leo@exemplo.test', telefone: '67999990000', senha: 'senha-de-teste' })
  const { corpo: p } = await nav('POST', '/pedidos', pedido(2490))
  const parar = new AbortController()
  const res = await fetch(`${base}/eventos`, { headers: { cookie: cad.cookies[0].split(';')[0] }, signal: parar.signal })
  const leitor = res.body!.pipeThrough(new TextDecoderStream()).getReader()
  await leitor.read()
  await chefe('POST', `/painel/pedidos/${p.id}/avancar`, { de: 'recebido' })
  assert.match((await leitor.read()).value!, /event: pedidos/)
  parar.abort()
})
