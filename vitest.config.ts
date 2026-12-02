import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

// Alias igual ao do tsconfig ("@/*" → src/*), para os testes poderem importar
// módulos do app que usam "@/..." (ex.: RateioView.tsx no teste do rateio).
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
})
