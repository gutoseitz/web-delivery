import { readdir, readFile } from 'node:fs/promises'
import { CUPONS, GRUPOS, PRODUTOS } from '../../comum/cardapio.ts'
import { LOJA_INICIAL } from '../../comum/loja.ts'

export type Linha = Record<string, any>
export interface Consulta { query(sql: string, valores?: unknown[]): Promise<{ rows: Linha[] }> }
export interface Banco extends Consulta {
  transacao<T>(fn: (c: Consulta) => Promise<T>): Promise<T>
  executar(sql: string, c?: Consulta): Promise<void>
  fechar(): Promise<void>
}

export async function abrirPostgres(url: string): Promise<Banco> {
  const { default: pg } = await import('pg')
  const pool = new pg.Pool({ connectionString: url, max: 5 })
  // O banco gratuito derruba conexões paradas; sem isto, o erro encerraria a API.
  pool.on('error', (e) => console.error('Conexão com o banco perdida:', e.message))
  return {
    query: (sql, valores) => pool.query(sql, valores),
    async transacao(fn) {
      const c = await pool.connect()
      try {
        await c.query('begin')
        const r = await fn(c)
        await c.query('commit')
        return r
      } catch (e) {
        await c.query('rollback').catch(() => {})
        throw e
      } finally {
        c.release()
      }
    },
    executar: async (sql, c) => { await (c ?? pool).query(sql) },
    fechar: () => pool.end(),
  }
}

/** PostgreSQL embutido, para desenvolver e testar sem instalar nada. Sem pasta, fica só na memória. */
export async function abrirEmbutido(pasta?: string): Promise<Banco> {
  const { PGlite } = await import('@electric-sql/pglite')
  const db = await PGlite.create(pasta)
  return {
    query: (sql, valores) => db.query<Linha>(sql, valores),
    transacao: (fn) => db.transaction((tx) => fn(tx as unknown as Consulta)) as Promise<never>,
    executar: async (sql, c) => { await ((c as unknown as typeof db) ?? db).exec(sql) },
    fechar: () => db.close(),
  }
}

export async function migrar(banco: Banco) {
  const pasta = new URL('../migracoes/', import.meta.url)
  const arquivos = (await readdir(pasta)).filter((a) => a.endsWith('.sql')).sort()
  await banco.executar('create table if not exists migracoes (nome text primary key, em timestamptz not null default now())')
  await banco.transacao(async (c) => {
    await c.query('lock table migracoes')
    const feitas = new Set((await c.query('select nome from migracoes')).rows.map((l) => l.nome))
    const novas = arquivos.filter((a) => !feitas.has(a))
    for (const nome of novas) {
      await banco.executar(await readFile(new URL(nome, pasta), 'utf8'), c)
      await c.query('insert into migracoes (nome) values ($1)', [nome])
    }
    // Loja nova começa com o cardápio de exemplo; depois disso, quem manda é o painel.
    const { rows } = await c.query('insert into loja (dados) values ($1::jsonb) on conflict do nothing returning id', [JSON.stringify(LOJA_INICIAL)])
    if (rows.length > 0) await semear(c)
    // Também completa a loja que já existia: os produtos de exemplo ganham as opções.
    if (novas.includes('002_opcoes.sql')) {
      for (const g of GRUPOS) {
        await c.query('insert into grupos (id, nome, minimo, maximo, opcoes) values ($1,$2,$3,$4,$5::jsonb)', [g.id, g.nome, g.minimo, g.maximo, JSON.stringify(g.opcoes)])
      }
      for (const p of PRODUTOS) await c.query('update produtos set grupos = $2::jsonb where id = $1', [p.id, JSON.stringify(p.grupos)])
    }
  })
}

async function semear(c: Consulta) {
  for (const p of PRODUTOS) {
    await c.query(
      'insert into produtos (id, nome, descricao, categoria, preco, foto, figura, ingredientes) values ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)',
      [p.id, p.nome, p.descricao, p.categoria, p.preco, p.foto ?? null, p.figura ?? null, p.ingredientes ? JSON.stringify(p.ingredientes) : null])
  }
  for (const k of CUPONS) {
    await c.query('insert into cupons (codigo, tipo, valor, minimo, so_primeiro_pedido) values ($1,$2,$3,$4,$5)',
      [k.codigo, k.tipo, k.valor, k.minimo, k.soPrimeiroPedido])
  }
}
