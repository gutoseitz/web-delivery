import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const pasta = (caminho: string) => fileURLToPath(new URL(caminho, import.meta.url))

// Dois sites do mesmo código: a demonstração, no GitHub Pages em /web-delivery/,
// e o modo "api", servido pela própria API na raiz do domínio.
export default defineConfig(({ command, isPreview, mode }) => {
  const api = mode === 'api'
  return {
    base: !api && (command === 'build' || isPreview) ? '/web-delivery/' : '/',
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@comum': pasta('../comum') } },
    build: { outDir: api ? 'dist-api' : 'dist' },
    server: {
      port: api ? 5611 : 5610,
      strictPort: true,
      fs: { allow: [pasta('..')] },
      // Mantém o endereço original: a API recusa chamadas vindas de outra origem.
      proxy: api ? { '/api': { target: 'http://localhost:3333', changeOrigin: false } } : undefined,
    },
  }
})
