import type { Response } from 'express'

export type Assunto = 'pedidos' | 'loja' | 'salao'
interface Ouvinte { res: Response; clienteId?: string; equipe: boolean }

/** Avisa as telas abertas que algo mudou; elas buscam os dados de novo. Vale para uma instância da API. */
export function criarEventos() {
  const ouvintes = new Set<Ouvinte>()
  const enviar = (o: Ouvinte, assunto: Assunto) => o.res.write(`event: ${assunto}\ndata: 1\n\n`)
  const pulso = setInterval(() => ouvintes.forEach((o) => o.res.write(': oi\n\n')), 25_000)
  pulso.unref()
  return {
    ouvir(o: Ouvinte) {
      o.res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' })
      o.res.write('retry: 3000\n\n')
      ouvintes.add(o)
      o.res.on('close', () => ouvintes.delete(o))
    },
    pedidoMudou: (clienteId?: string) => ouvintes.forEach((o) => { if (o.equipe || (clienteId && o.clienteId === clienteId)) enviar(o, 'pedidos') }),
    salaoMudou: () => ouvintes.forEach((o) => { if (o.equipe) enviar(o, 'salao') }),
    lojaMudou: () => ouvintes.forEach((o) => enviar(o, 'loja')),
    encerrar() {
      clearInterval(pulso)
      ouvintes.forEach((o) => o.res.end())
    },
  }
}
export type Eventos = ReturnType<typeof criarEventos>
