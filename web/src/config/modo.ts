/** Com a API, os dados vêm do servidor. Sem ela, o site é a demonstração que grava só no navegador. */
export const COM_API = import.meta.env.VITE_API === '1'
export const DEMONSTRACAO = !COM_API
