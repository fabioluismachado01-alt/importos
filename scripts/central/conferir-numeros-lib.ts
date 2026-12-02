// Parte pura do script de conferência de números (B-09). Sem banco, sem rede.
import { createHash } from 'node:crypto'
import { calcularGravacaoMes, montarConfigBase, type LancamentoDoMes, type FaturamentoMesConfig, type EmpresaAliquota, type FinanceConfigLinha } from '../../src/engines/recalculo-mes'
import { calcularCurvaABC, type PedidoCurvaABC, type CanceladoCurvaABC } from '../../src/lib/curva-abc'
import { custoTotalLinha } from '../../src/lib/ml-calculos'

export const TOLERANCIA = 0.005

// Só a base restaurada (homologação). Nunca o Supabase de produção.
export function urlPermitida(url: string | undefined): { ok: true } | { ok: false; motivo: string } {
  if (!url) return { ok: false, motivo: 'Defina CONFERIR_DB_URL com a base RESTAURADA (Postgres local de homologação).' }
  let host = ''
  try { host = new URL(url).hostname.toLowerCase() } catch { return { ok: false, motivo: 'CONFERIR_DB_URL inválida.' } }
  if (/supabase\.(co|com|net)$|pooler\.supabase|\.supabase\./.test(host)) {
    return { ok: false, motivo: `Recusado: ${host} é Supabase (produção). Este script roda só na base restaurada.` }
  }
  return { ok: true }
}

export type MesGravado = {
  id: string
  workspace_id: string
  ano: number
  mes: number
  das_vencimento: Date | null
} & Record<string, unknown> & NonNullable<FaturamentoMesConfig>

export type Diferenca = { campo: string; gravado: number | string | null; recalculado: number | string }

const dataISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function conferirMes(
  fat: MesGravado,
  lancamentos: LancamentoDoMes[],
  empresa: EmpresaAliquota,
  finConfig: FinanceConfigLinha,
): Diferenca[] {
  const recalc = calcularGravacaoMes(lancamentos, fat, montarConfigBase(empresa, finConfig), fat.ano, fat.mes)
  const difs: Diferenca[] = []
  for (const [campo, valor] of Object.entries(recalc)) {
    const gravado = fat[campo]
    if (valor instanceof Date) {
      const g = gravado instanceof Date ? dataISO(gravado) : null
      if (g !== dataISO(valor)) difs.push({ campo, gravado: g, recalculado: dataISO(valor) })
    } else if (typeof valor === 'number') {
      const g = gravado == null ? null : Number(gravado)
      if (g == null || !Number.isFinite(g) || Math.abs(g - valor) > TOLERANCIA) {
        difs.push({ campo, gravado: g, recalculado: Math.round(valor * 10000) / 10000 })
      }
    }
  }
  return difs
}

export type LinhaReceita = { workspace_id: string; ano: number; mes: number; canal: string | null; valor: number }

export function receitasPorCanal(linhas: LinhaReceita[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const l of linhas) {
    const k = `${l.workspace_id}|${l.ano}-${String(l.mes).padStart(2, '0')}|${l.canal ?? 'SEM_CANAL'}`
    out[k] = (out[k] ?? 0) + l.valor
  }
  return Object.fromEntries(Object.keys(out).sort().map((k) => [k, Math.round(out[k] * 100) / 100]))
}

export function curvaABCComHash(pedidos: PedidoCurvaABC[], cancelados: CanceladoCurvaABC[]) {
  // Em empate de faturamento, a curva depende da ordem de entrada (sort estável); por isso
  // o script lê os pedidos sempre ORDER BY id, e a mesma base dá sempre o mesmo hash.
  const curva = calcularCurvaABC(pedidos, cancelados)
  return { itens: curva.length, hash: hashEstavel(curva) }
}

export type PedidoCMV = { workspace_id: string; data_compra: Date; custo_produto: number | null; quantidade: number }

export function cmvPorMes(pedidos: PedidoCMV[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const p of pedidos) {
    const k = `${p.workspace_id}|${p.data_compra.getFullYear()}-${String(p.data_compra.getMonth() + 1).padStart(2, '0')}`
    out[k] = (out[k] ?? 0) + custoTotalLinha(p)
  }
  return Object.fromEntries(Object.keys(out).sort().map((k) => [k, Math.round(out[k] * 100) / 100]))
}

export function hashEstavel(valor: unknown): string {
  const json = JSON.stringify(valor, (_k, v) => (typeof v === 'number' ? Math.round(v * 10000) / 10000 : v))
  return createHash('sha256').update(json).digest('hex')
}
