import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import type { CookieOptions, Request, Response } from 'express'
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

export type Papel = 'cliente' | 'dono'
const COOKIE: Record<Papel, string> = { cliente: 'wd_cliente', dono: 'wd_dono' }
const DIAS: Record<Papel, number> = { cliente: 30, dono: 7 }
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
    async abrir(res: Response, papel: Papel, usuarioId: string, c: Consulta = banco) {
      const token = randomBytes(32).toString('base64url')
      const expira = new Date(Date.now() + DIAS[papel] * 86_400_000)
      await c.query('delete from sessoes where expira_em < now()')
      await c.query('insert into sessoes values ($1, $2, $3)', [resumo(token), usuarioId, expira.toISOString()])
      res.cookie(COOKIE[papel], token, { ...opcoes, expires: expira })
    },
    async fechar(req: Request, res: Response, papel: Papel) {
      const token = lerCookie(req, COOKIE[papel])
      if (token) await banco.query('delete from sessoes where token_hash = $1', [resumo(token)])
      res.clearCookie(COOKIE[papel], opcoes)
    },
    async usuario(req: Request, papel: Papel): Promise<Linha | undefined> {
      const token = lerCookie(req, COOKIE[papel])
      if (!token) return undefined
      return (await banco.query(
        'select u.* from sessoes s join usuarios u on u.id = s.usuario_id where s.token_hash = $1 and s.expira_em > now() and u.papel = $2',
        [resumo(token), papel])).rows[0]
    },
    async exigir(req: Request, papel: Papel): Promise<Linha> {
      const usuario = await this.usuario(req, papel)
      if (!usuario) throw new Recusa(401, papel === 'dono' ? 'Entre no painel para continuar.' : 'Entre na sua conta para continuar.')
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
