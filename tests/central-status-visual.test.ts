import { describe, expect, it } from 'vitest'
import { classificarSyncML, estadoLocalRelevante } from '../src/lib/central/status-sync-ml'

describe('Estado visual do sync ML', () => {
  const antes = '2026-12-01T12:00:00Z', depois = '2026-12-01T12:05:00Z'
  it('não pinta erros ou resultados parciais como sucesso', () => {
    expect(classificarSyncML(0,3)).toBe('erro')
    expect(classificarSyncML(7,2)).toBe('parcial')
    expect(classificarSyncML(0,0)).toBe('sucesso')
  })
  it('prefere registro mais recente, sem esconder operação em andamento', () => {
    const erro = { resultado:'erro' as const, instante:antes }
    expect(estadoLocalRelevante({tipo:'registrado',instante:depois},erro)).toBeNull()
    expect(estadoLocalRelevante({tipo:'registrado',instante:antes},{...erro,instante:depois})?.resultado).toBe('erro')
    expect(estadoLocalRelevante({tipo:'registrado',instante:depois},{...erro,resultado:'sincronizando'})?.resultado).toBe('sincronizando')
    expect(estadoLocalRelevante({tipo:'desconectado'},erro)).toBeNull()
  })
})
