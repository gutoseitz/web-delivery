import { useEffect, useRef, useState } from 'react'
import { imprimirNovos, ligarAutomatica, useAutomatica } from '../store/impressao'
import { useLoja } from '../store/loja'

/** Trabalha em qualquer página do painel. Com várias abas abertas, só uma imprime. */
export function ImpressoraAutomatica() {
  const ligada = useAutomatica((s) => s.ligada)
  const pedidos = useLoja((s) => s.pedidos)
  const [daVez, setDaVez] = useState(false)

  useEffect(() => {
    if (!ligada) return
    const parar = new AbortController()
    // O navegador entrega a trava a uma aba por vez e a repassa quando essa aba fecha.
    navigator.locks.request('web-delivery:impressora', { signal: parar.signal }, async () => {
      if (parar.signal.aborted) return
      setDaVez(true)
      await new Promise((r) => parar.signal.addEventListener('abort', r))
    }).catch(() => {}) // desligou antes de chegar a vez
    return () => { parar.abort(); setDaVez(false) }
  }, [ligada])

  // Separado do efeito abaixo: um pedido que chega no meio de uma impressão não pode parar a fila.
  const ativa = useRef(false)
  useEffect(() => {
    ativa.current = ligada && daVez
    return () => { ativa.current = false }
  }, [ligada, daVez])

  useEffect(() => {
    if (ligada && daVez) void imprimirNovos(() => ativa.current)
  }, [ligada, daVez, pedidos])

  return null
}

export function OpcaoAutomatica() {
  const ligada = useAutomatica((s) => s.ligada)
  return (
    <div className="mb-6 rounded-2xl bg-white px-4 py-2">
      <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold">
        <input type="checkbox" className="size-5 shrink-0 accent-alface" checked={ligada} onChange={(e) => ligarAutomatica(e.target.checked)} />
        Imprimir pedidos novos sozinho, neste aparelho
      </label>
      {ligada && <p className="pb-2 pl-8 text-sm text-tinta-suave">Deixe o painel aberto. Ligue em um aparelho só, para a comanda não sair repetida.</p>}
    </div>
  )
}
