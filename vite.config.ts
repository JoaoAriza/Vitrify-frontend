/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Destino do proxy. Padrão: o backend em 127.0.0.1:8081. Para mudar, crie um
 * .env neste repositório com BACKEND_URL=... — o prefixo 'BACKEND_' faz o Vite
 * carregar só essa variável, e ela não vai para o bundle (só VITE_* vai).
 */
const env = loadEnv('development', import.meta.dirname, 'BACKEND_')
const backend = env.BACKEND_URL || 'http://127.0.0.1:8081'

export default defineConfig({
  plugins: [react()],
  server: {
    // Só loopback (regra 1 do HANDOFF).
    host: '127.0.0.1',
    port: 5174,
    strictPort: true,
    proxy: {
      '/api': { target: backend },
      '/preview': { target: backend },
      '/actuator': { target: backend },
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 5174,
    strictPort: true,
  },
  build: {
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: true,
  },
})
