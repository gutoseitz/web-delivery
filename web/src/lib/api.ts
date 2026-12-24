import type { Resultado } from '@comum/tipos.ts'

export type Resposta<T> = { ok: true; valor: T } | { ok: false; erro: string; status: number }

export async function pedir<T = undefined>(metodo: string, caminho: string, corpo?: unknown): Promise<Resposta<T>> {
  try {
    const res = await fetch(`/api${caminho}`, {
      method: metodo,
      headers: corpo === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
    const dados = await res.json()
    return res.ok ? { ok: true, valor: dados } : { ok: false, erro: dados.erro, status: res.status }
  } catch {
    return { ok: false, erro: 'Não consegui falar com o servidor. Confira a internet e tente de novo.', status: 0 }
  }
}

export const simplificar = (r: Resposta<unknown>): Resultado => (r.ok ? { ok: true, valor: undefined } : { ok: false, erro: r.erro })
