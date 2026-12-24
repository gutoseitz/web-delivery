import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { criarApp } from './app.ts'
import { abrirEmbutido, abrirPostgres, migrar } from './banco.ts'
import { definirDono, SENHA_DE_EXEMPLO } from './seguranca.ts'

const { DATABASE_URL, DONO_EMAIL, DONO_SENHA, NODE_ENV, PORT = '3333', TRUSTED_PROXIES = '0', FUSO } = process.env
const producao = NODE_ENV === 'production'
const pasta = (caminho: string) => fileURLToPath(new URL(caminho, import.meta.url))

if (producao && !DATABASE_URL) throw new Error('Defina DATABASE_URL: em produção os dados precisam de um PostgreSQL de verdade.')
const banco = DATABASE_URL ? await abrirPostgres(DATABASE_URL) : await abrirEmbutido(pasta('../.dados'))
await migrar(banco)

const temDono = (await banco.query("select 1 from usuarios where papel = 'dono' limit 1")).rows.length > 0
if (!temDono) {
  if (!DONO_EMAIL || !DONO_SENHA) console.warn('Sem dono cadastrado: defina DONO_EMAIL e DONO_SENHA para abrir o painel.')
  else if (producao && DONO_SENHA === SENHA_DE_EXEMPLO) throw new Error('Troque a DONO_SENHA de exemplo antes de publicar.')
  else await definirDono(banco, DONO_EMAIL, DONO_SENHA)
}

const site = pasta('../../web/dist-api')
const { app, eventos } = criarApp({
  banco, producao, proxies: Number(TRUSTED_PROXIES), fuso: FUSO, site: existsSync(site) ? site : undefined,
})
const servidor = app.listen(Number(PORT), () => console.log(`API no ar em http://localhost:${PORT}`))

for (const sinal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(sinal, () => {
    eventos.encerrar()
    servidor.close(() => banco.fechar().finally(() => process.exit(0)))
  })
}
