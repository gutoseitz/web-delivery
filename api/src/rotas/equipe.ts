import { Router } from 'express'
import type { Banco } from '../banco.ts'
import { hashSenha, Recusa } from '../seguranca.ts'
import { esquemas, validar, validarId } from '../validacao.ts'

/** Caixas e garçons, cadastrados pelo dono. */
export function rotasEquipe(banco: Banco) {
  const r = Router()

  r.get('/equipe', async (_req, res) => {
    res.json((await banco.query("select id, nome, email, papel, ativo from usuarios where papel in ('caixa', 'garcom') order by nome")).rows)
  })

  r.post('/equipe', async (req, res) => {
    const f = validar(esquemas.funcionario, req.body)
    const { rows } = await banco.query(
      'insert into usuarios (papel, nome, email, senha_hash) values ($1, $2, $3, $4) on conflict do nothing returning id',
      [f.papel, f.nome, f.email, await hashSenha(f.senha)])
    if (!rows[0]) throw new Recusa(409, 'Já existe alguém da equipe com esse e-mail.')
    res.status(201).json(null)
  })

  r.patch('/equipe/:id', async (req, res) => {
    const id = validarId(req.params.id, 'Pessoa não encontrada.')
    const m = validar(esquemas.mudancaFuncionario, req.body)
    const hash = m.senha ? await hashSenha(m.senha) : null
    await banco.transacao(async (c) => {
      const { rows } = await c.query(
        `update usuarios set ativo = coalesce($2::boolean, ativo), senha_hash = coalesce($3::text, senha_hash)
         where id = $1 and papel in ('caixa', 'garcom') returning id`, [id, m.ativo ?? null, hash])
      if (!rows[0]) throw new Recusa(404, 'Pessoa não encontrada.')
      // Quem foi desligado ou trocou de senha precisa entrar de novo.
      await c.query('delete from sessoes where usuario_id = $1', [id])
    })
    res.json(null)
  })

  return r
}
