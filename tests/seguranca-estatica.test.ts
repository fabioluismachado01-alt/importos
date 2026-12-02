// Checagens estáticas de segurança da Fase 1A (leem o código-fonte, sem banco nem rede).
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const raiz = join(__dirname, '..')
const ler = (p: string) => readFileSync(join(raiz, p), 'utf8')

describe('S-01: /api/ml-proxy fechado', () => {
  it('não está entre as rotas públicas do proxy', () => {
    expect(ler('src/proxy.ts')).not.toMatch(/['"]\/api\/ml-proxy['"]/)
  })
  it('exige sessão, valida o caminho e não responde com CORS aberto', () => {
    const rota = ler('src/app/api/ml-proxy/route.ts')
    expect(rota).toMatch(/getAuthUser\(\)/)
    expect(rota).toMatch(/caminhoMLPermitido\(/)
    expect(rota).not.toMatch(/Access-Control-Allow-Origin/)
    expect(rota).not.toMatch(/export async function OPTIONS/)
  })
})
