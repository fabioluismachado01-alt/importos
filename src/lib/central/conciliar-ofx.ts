import type { LinhaOfx } from './ofx'

export type ParcelaConciliavel = { id: string; data: string; centavos: number; descricao: string }
/**
 * SUGERIDA: mesmo valor e direção, dentro da tolerância de dias.
 * VALOR DIFERENTE: mesma direção e data na tolerância, valor diferente (juros/multa ou desconto);
 *   é pendência a aprovar, não erro.
 * CONFERIR: mais de um par possível; o usuário escolhe.
 * SEM LANÇAMENTO: nenhuma conta em aberto corresponde à linha do banco.
 */
export type EstadoConciliacao = 'SUGERIDA' | 'VALOR DIFERENTE' | 'CONFERIR' | 'SEM LANÇAMENTO'
export type AjusteOfx = { juros: number; desconto: number }
export type ConciliacaoOfx = {
  linha: LinhaOfx
  sugestao: ParcelaConciliavel | null
  estado: EstadoConciliacao
  dias: number | null
  ajuste: AjusteOfx | null
}

export const TOLERANCIA_DIAS_PADRAO = 5
export const TOLERANCIA_DIAS_MAX = 30
/** Diferença de valor aceita como sugestão "VALOR DIFERENTE": até 10% da parcela. */
export const MARGEM_VALOR_PADRAO = 0.1

const DIA = 86_400_000
export function diasEntre(a: string, b: string) {
  return Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / DIA)
}

/** Diferença em módulo: pago/recebido a mais = juros/multa; a menos = desconto. */
export function ajusteDaDiferenca(linhaCentavos: number, parcelaCentavos: number): AjusteOfx {
  const dif = Math.abs(linhaCentavos) - Math.abs(parcelaCentavos)
  return { juros: dif > 0 ? dif : 0, desconto: dif < 0 ? -dif : 0 }
}

export function lerTolerancia(valor: unknown) {
  if (valor === null || valor === undefined || valor === '') return TOLERANCIA_DIAS_PADRAO
  if (typeof valor !== 'string' || !/^\d{1,2}$/.test(valor) || Number(valor) > TOLERANCIA_DIAS_MAX) {
    throw new RangeError('Tolerância de dias entre 0 e ' + TOLERANCIA_DIAS_MAX + '.')
  }
  return Number(valor)
}

function unicoMelhor<T>(itens: T[], nota: (x: T) => number[]): T | null {
  if (!itens.length) return null
  const ord = [...itens].sort((a, b) => {
    const na = nota(a), nb = nota(b)
    for (let i = 0; i < na.length; i++) if (na[i] !== nb[i]) return na[i] - nb[i]
    return 0
  })
  if (ord.length > 1 && nota(ord[0]).every((v, i) => v === nota(ord[1])[i])) return null
  return ord[0]
}

export function sugerirConciliacaoOfx(
  linhas: readonly LinhaOfx[],
  parcelas: readonly ParcelaConciliavel[],
  { toleranciaDias = TOLERANCIA_DIAS_PADRAO, margemValor = MARGEM_VALOR_PADRAO } = {},
): ConciliacaoOfx[] {
  const prelim = linhas.map((linha): ConciliacaoOfx => {
    const vazio = { linha, sugestao: null, dias: null, ajuste: null }
    if (linha.centavos === 0) return { ...vazio, estado: 'SEM LANÇAMENTO' }
    const janela = parcelas.filter(p => Math.sign(p.centavos) === Math.sign(linha.centavos) &&
      Math.abs(diasEntre(linha.data, p.data)) <= toleranciaDias)
    const exatas = janela.filter(p => p.centavos === linha.centavos)
    if (exatas.length) {
      const melhor = unicoMelhor(exatas, p => [Math.abs(diasEntre(linha.data, p.data))])
      return melhor
        ? { linha, sugestao: melhor, estado: 'SUGERIDA', dias: diasEntre(linha.data, melhor.data), ajuste: null }
        : { ...vazio, estado: 'CONFERIR' }
    }
    const proximas = janela.filter(p => Math.abs(linha.centavos - p.centavos) <= Math.abs(p.centavos) * margemValor)
    if (!proximas.length) return { ...vazio, estado: 'SEM LANÇAMENTO' }
    const melhor = unicoMelhor(proximas, p => [Math.abs(linha.centavos - p.centavos), Math.abs(diasEntre(linha.data, p.data))])
    return melhor
      ? { linha, sugestao: melhor, estado: 'VALOR DIFERENTE', dias: diasEntre(linha.data, melhor.data), ajuste: ajusteDaDiferenca(linha.centavos, melhor.centavos) }
      : { ...vazio, estado: 'CONFERIR' }
  })
  // Uma parcela só pode ir para uma linha: se duas linhas apontam para ela, as duas ficam para conferir.
  const uso = new Map<string, number>()
  for (const r of prelim) if (r.sugestao) uso.set(r.sugestao.id, (uso.get(r.sugestao.id) ?? 0) + 1)
  return prelim.map(r => r.sugestao && (uso.get(r.sugestao.id) ?? 0) > 1
    ? { linha: r.linha, sugestao: null, estado: 'CONFERIR', dias: null, ajuste: null }
    : r)
}
