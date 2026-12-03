// DECISOES 03/12/2026: integração Notaas só com homologação. Nenhum código da aplicação chama o
// endpoint de emissão (nem com dryRun): o antigo src/lib/central/nota-dry-run.ts foi removido.
// Quando a integração de homologação entrar, este teste é revisto junto com o Revisor.
import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap(n => {
    const p = join(dir, n)
    return statSync(p).isDirectory() ? arquivos(p) : /\.(ts|tsx|js|mjs|cjs)$/.test(n) ? [p] : []
  })
}

describe('Fiscal: nenhuma chamada de emissão real', () => {
  it('src/ não referencia o endpoint de emissão nem a plataforma Notaas de produção', () => {
    const achados = arquivos(join(__dirname, '..', 'src')).filter(f => /notaas\.com\.br|\/nfe\/emitir/i.test(readFileSync(f, 'utf8')))
    expect(achados).toEqual([])
  })
})
