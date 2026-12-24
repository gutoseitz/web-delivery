const formato = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export const reais = (centavos: number) => formato.format(centavos / 100)

/** "1.234,50", "24,9" ou "24.90" → centavos. Devolve null se não for um valor válido. */
export function lerReais(texto: string): number | null {
  let t = texto.replace(/[R$\s]/g, '')
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null
  return Math.round(Number(t) * 100)
}
