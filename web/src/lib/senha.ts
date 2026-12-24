const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')

export const gerarSal = () => hex(crypto.getRandomValues(new Uint8Array(16)))

/** Provisório: enquanto não há servidor, evita guardar a senha em texto puro no navegador. */
export async function hashSenha(senha: string, sal: string): Promise<string> {
  const enc = new TextEncoder()
  const chave = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(sal), iterations: 210_000 }, chave, 256)
  return hex(new Uint8Array(bits))
}
