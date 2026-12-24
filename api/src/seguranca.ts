import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import type { CookieOptions, Request, RequestHandler, Response } from 'express'
import type { Papel } from '../../comum/tipos.ts'
import type { Banco, Consulta, Linha } from './banco.ts'

export class Recusa extends Error {
  status: number
  constructor(status: number, mensagem: string) {
    super(mensagem)
    this.status = status
  }
}

const derivar = promisify(scrypt) as (senha: string, sal: Buffer, tamanho: number) => Promise<Buffer>

export async function hashSenha(senha: string): Promise<string> {
  const sal = randomBytes(16)
  return `${sal.toString('base64')}:${(await derivar(senha, sal, 32)).toString('base64')}`
}

const FALSO = `${randomBytes(16).toString('base64')}:${randomBytes(32).toString('base64')}`

/** Sem hash (conta inexistente), faz a mesma conta, para o tempo de resposta não revelar quem tem cadastro. */
export async function senhaConfere(senha: string, hash: string = FALSO): Promise<boolean> {
  const [sal, certo] = hash.split(':').map((p) => Buffer.from(p, 'base64'))
  return timingSafeEqual(await derivar(senha, sal, 32), certo)
}

/** Duas sessões independentes: a do cliente na loja e a de quem trabalha no painel. */
export type Acesso = 'cliente' | 'equipe'
const COOKIE: Record<Acesso, string> = { cliente: 'wd_cliente', equipe: 'wd_dono' }
const DIAS: Record<Acesso, number> = { cliente: 30, equipe: 7 }
const resumo = (token: string) => createHash('sha256').update(token).digest('hex')

function lerCookie(req: Request, nome: string): string | undefined {
  for (const parte of (req.headers.cookie ?? '').split(';')) {
    const [chave, valor] = parte.trim().split('=')
    if (chave === nome) return valor
  }
}

export function criarSessoes(banco: Banco, producao: boolean) {
  const opcoes: CookieOptions = { httpOnly: true, sameSite: 'lax', secure: producao, path: '/api' }
  return {
    async abrir(res: Response, papel: Acesso, usuarioId: string, c: Consulta = banco) {
      const token = randomBytes(32).toString('base64url')
      const expira = new Date(Date.now() + DIAS[papel] * 86_400_000)
      await c.query('delete from sessoes where expira_em < now()')
      await c.query('insert into sessoes values ($1, $2, $3)', [resumo(token), usuarioId, expira.toISOString()])
      res.cookie(COOKIE[papel], token, { ...opcoes, expires: expira })
    },
    async fechar(req: Request, res: Response, papel: Acesso) {
      const token = lerCookie(req, COOKIE[papel])
      if (token) await banco.query('delete from sessoes where token_hash = $1', [resumo(token)])
      res.clearCookie(COOKIE[papel], opcoes)
    },
    async usuario(req: Request, papel: Acesso): Promise<Linha | undefined> {
      const token = lerCookie(req, COOKIE[papel])
      if (!token) return undefined
      return (await banco.query(
        'select u.* from sessoes s join usuarios u on u.id = s.usuario_id where s.token_hash = $1 and s.expira_em > now() and u.ativo and (u.papel = \'cliente\') = $2',
        [resumo(token), papel === 'cliente'])).rows[0]
    },
    async exigir(req: Request, papel: Acesso): Promise<Linha> {
      const usuario = await this.usuario(req, papel)
      if (!usuario) throw new Recusa(401, papel === 'equipe' ? 'Entre no painel para continuar.' : 'Entre na sua conta para continuar.')
      return usuario
    },
  }
}
export type Sessoes = ReturnType<typeof criarSessoes>

export const SENHA_DE_EXEMPLO = 'troque-esta-senha'

/** Cria a conta do dono ou troca a senha dela, encerrando as sessões abertas. */
export async function definirDono(banco: Banco, email: string, senha: string) {
  if (senha.length < 10) throw new Error('A senha do dono precisa ter pelo menos 10 caracteres.')
  const hash = await hashSenha(senha)
  await banco.transacao(async (c) => {
    const { rows } = await c.query(
      `insert into usuarios (papel, nome, email, senha_hash) values ('dono', 'Dono', $1, $2)
       on conflict (papel, email) do update set senha_hash = excluded.senha_hash returning id`,
      [email.trim().toLowerCase(), hash])
    await c.query('delete from sessoes where usuario_id = $1', [rows[0].id])
  })
}

/** Libera a rota só para estes papéis da equipe. */
export const so = (...papeis: Papel[]): RequestHandler => (_req, res, next) => {
  if (!papeis.includes(res.locals.equipe.papel)) throw new Recusa(403, 'Seu acesso não permite fazer isso.')
  next()
}
