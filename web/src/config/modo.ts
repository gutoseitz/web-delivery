/** Com a API, os dados vêm do servidor. Sem ela, o site é a demonstração que grava só no navegador. */
export const COM_API = import.meta.env.VITE_API === '1'
export const DEMONSTRACAO = !COM_API
/** Avisa que nada é entregue ou cobrado. Para vender de verdade, tire VITE_LOJA_DE_TESTE do render.yaml. */
export const LOJA_DE_TESTE = DEMONSTRACAO || import.meta.env.VITE_LOJA_DE_TESTE === '1'
