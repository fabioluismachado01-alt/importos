import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

// Alias igual ao do tsconfig ("@/*" → src/*), para os testes poderem importar
// módulos do app que usam "@/..." (ex.: RateioView.tsx no teste do rateio).
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // como no guia de testes do Next: 'server-only' vira módulo vazio nos testes
      'server-only': fileURLToPath(new URL('./tests/mocks/server-only.ts', import.meta.url)),
    },
  },
})
