import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// No GitHub Pages o site fica em /web-delivery/; no desenvolvimento, na raiz.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/web-delivery/' : '/',
  plugins: [react(), tailwindcss()],
  server: { port: 5610, strictPort: true },
}))
