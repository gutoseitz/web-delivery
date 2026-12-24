import express, { type ErrorRequestHandler } from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import type { Banco } from './banco.ts'
import { criarEventos } from './eventos.ts'
import { rotasCliente } from './rotas/cliente.ts'
import { rotasPainel } from './rotas/painel.ts'
import { criarSessoes, Recusa } from './seguranca.ts'

export interface Opcoes {
  banco: Banco
  producao?: boolean
  /** Quantos proxies ficam na frente da API; define de onde sai o IP usado nos limites. */
  proxies?: number
  fuso?: string
  /** Pasta com o site já construído, servido na mesma origem da API. */
  site?: string
  limites?: { entrada: number; pedidos: number }
}

export function criarApp({ banco, producao = false, proxies = 0, fuso = 'America/Sao_Paulo', site, limites = { entrada: 10, pedidos: 60 } }: Opcoes) {
  const app = express()
  const sessoes = criarSessoes(banco, producao)
  const eventos = criarEventos()
  const limite = (limit: number, soFalhas: boolean) => rateLimit({
    windowMs: 15 * 60_000, limit, skipSuccessfulRequests: soFalhas, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { erro: 'Muitas tentativas. Espere alguns minutos e tente de novo.' },
  })

  app.set('trust proxy', proxies)
  app.use(helmet({
    contentSecurityPolicy: { directives: { 'img-src': ["'self'", 'https:', 'data:'], 'upgrade-insecure-requests': producao ? [] : null } },
  }))

  // Não consulta o banco: a hospedagem chama isto o tempo todo e o banco gratuito nunca descansaria.
  app.get('/api/saude', (_req, res) => { res.json({ ok: true }) })

  const api = express.Router()
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    // Outro site não pode mandar pedidos em nome de quem está logado.
    const origem = req.headers.origin
    if (req.method !== 'GET' && origem && URL.parse(origem)?.host !== req.headers.host) throw new Recusa(403, 'Origem não permitida.')
    next()
  })
  api.use(express.json({ limit: '50kb' }))
  const partes = { banco, sessoes, eventos, fuso, limiteEntrada: limite(limites.entrada, true), limitePedidos: limite(limites.pedidos, false) }
  api.use('/painel', rotasPainel({ ...partes, limiteEntrada: limite(limites.entrada, true) }))
  api.use(rotasCliente(partes))
  api.use(() => { throw new Recusa(404, 'Endereço não encontrado.') })
  app.use('/api', api)

  if (site) {
    app.use('/assets', express.static(`${site}/assets`, { immutable: true, maxAge: '1y', fallthrough: false }))
    app.use(express.static(site))
    // As rotas do site são resolvidas no navegador; qualquer outra página recebe o index.
    app.get('/{*caminho}', (_req, res) => { res.sendFile('index.html', { root: site }) })
  }

  const tratarErro: ErrorRequestHandler = (erro, _req, res, next) => {
    if (res.headersSent) return next(erro)
    if (erro instanceof Recusa) return void res.status(erro.status).json({ erro: erro.message })
    if (erro.status >= 400 && erro.status < 500) return void res.status(erro.status).json({ erro: 'Não entendi o que foi enviado.' })
    console.error(erro)
    res.status(500).json({ erro: 'Algo deu errado do nosso lado. Tente de novo em instantes.' })
  }
  app.use(tratarErro)
  return { app, eventos }
}
