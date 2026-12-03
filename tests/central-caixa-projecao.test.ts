import { describe, expect, it } from 'vitest'
import { dataProjetada, projetarCaixa } from '../src/lib/central/caixa-projecao'

const hoje = '2026-12-15'
const c = BigInt
const zero = c(0)
const pagar = (dia: string, v: number) => ({ dia, pagar: c(v), receber: zero })
const receber = (dia: string, v: number) => ({ dia, receber: c(v), pagar: zero })

describe('Caixa 30 dias', () => {
  it('inclui hoje e D+29 na virada do ano; vencidas em aberto entram hoje como atrasadas; D+30 fica fora', () => {
    const fim = dataProjetada(hoje, 29)
    expect(fim).toBe('2027-01-13')
    const p = projetarCaixa(hoje, c(10000), [
      pagar('2026-12-14', 7000), receber('2026-12-14', 99000),
      pagar(hoje, 4000), pagar(hoje, 2000), receber(hoje, 1000),
      receber(fim, 4000), pagar('2027-01-14', 99999),
    ])
    expect(p.serie).toHaveLength(30)
    expect(p.atrasado).toEqual({ pagar: c(7000), receber: c(99000) })
    expect(p.serie[0]).toMatchObject({ pagar: c(6000), receber: c(1000), atrasadoPagar: c(7000), atrasadoReceber: c(99000) })
    expect(p.serie[1]).toMatchObject({ atrasadoPagar: zero, atrasadoReceber: zero })
    // totais do período ficam separados das atrasadas
    expect(p.pagar).toBe(c(6000))
    expect(p.receber).toBe(c(5000))
    // saldo estimado: 10000 + 5000 - 6000 + 99000 - 7000
    expect(p.serie[0].previsto).toBe(c(10000 + 1000 - 6000 + 99000 - 7000))
    expect(p.previsto).toBe(c(101000))
    expect(p.semanas.map(s => s.receber)).toEqual([c(100000), zero, zero, zero, c(4000)])
    expect(p.semanas[0].pagar).toBe(c(13000))
  })
  it('preserva centavos acima do limite seguro de número e mostra o primeiro dia negativo', () => {
    const grande = c('9007199254740993')
    const p = projetarCaixa(hoje, grande, [
      { dia: '2026-12-16', pagar: grande + c(1), receber: zero },
      receber('2026-12-17', 2), pagar('2026-12-18', 3),
    ])
    expect(p.negativoEm).toBe('2026-12-16')
    expect(p.minimo).toEqual({ data: '2026-12-18', valor: c(-2) })
    expect(p.previsto).toBe(c(-2))
  })
  it('distingue saldo zero de ausência de conta corrente', () => {
    const rows = [pagar(hoje, 10)]
    expect(projetarCaixa(hoje, zero, rows).negativoEm).toBe(hoje)
    expect(projetarCaixa(hoje, null, rows)).toMatchObject({ saldoInicial: null, previsto: null, pagar: c(10), minimo: null, negativoEm: null })
  })
})

describe('Atrasadas na projeção', () => {
  it('conta a pagar atrasada pode antecipar o caixa negativo para hoje', () => {
    const p = projetarCaixa(hoje, c(5000), [pagar('2026-12-01', 6000), receber('2026-12-20', 10000)])
    expect(p.atrasado.pagar).toBe(c(6000))
    expect(p.negativoEm).toBe(hoje)
    expect(p.minimo).toEqual({ data: hoje, valor: c(-1000) })
    expect(p.previsto).toBe(c(9000))
  })
})
