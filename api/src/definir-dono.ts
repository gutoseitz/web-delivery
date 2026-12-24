// Cria a conta do dono ou troca a senha dela: DONO_EMAIL e DONO_SENHA no ambiente, depois `npm run dono`.
import { fileURLToPath } from 'node:url'
import { abrirEmbutido, abrirPostgres, migrar } from './banco.ts'
import { definirDono } from './seguranca.ts'

const { DATABASE_URL, DONO_EMAIL, DONO_SENHA } = process.env
if (!DONO_EMAIL || !DONO_SENHA) throw new Error('Defina DONO_EMAIL e DONO_SENHA.')
const banco = DATABASE_URL ? await abrirPostgres(DATABASE_URL) : await abrirEmbutido(fileURLToPath(new URL('../.dados', import.meta.url)))
await migrar(banco)
await definirDono(banco, DONO_EMAIL, DONO_SENHA)
await banco.fechar()
console.log('Conta do dono pronta.')
