import { dateSql } from './contas'

const ZERO = BigInt(0)
export const DIAS_CAIXA = 30
export type PrevisaoDia = { dia: string; pagar: bigint; receber: bigint }

function somarDia(a: Pick<PrevisaoDia, 'pagar' | 'receber'>, b: Pick<PrevisaoDia, 'pagar' | 'receber'>) {
  a.pagar += b.pagar
  a.receber += b.receber
}

export function dataProjetada(hoje: string, acrescimo: number) {
  const data = dateSql(hoje)
  data.setUTCDate(data.getUTCDate() + acrescimo)
  return data.toISOString().slice(0, 10)
}

export function projetarCaixa(hoje: string, saldoInicial: bigint | null, parcelas: readonly PrevisaoDia[]) {
  const dias = Array.from({ length: DIAS_CAIXA }, (_, i) => ({
    dia: dataProjetada(hoje, i), pagar: ZERO, receber: ZERO,
  }))
  const porDia = new Map(dias.map(dia => [dia.dia, dia]))
  const vencido = { pagar: ZERO, receber: ZERO }
  for (const row of parcelas) {
    if (row.dia < hoje) somarDia(vencido, row)
    else {
      const dia = porDia.get(row.dia)
      if (dia) somarDia(dia, row)
    }
  }
  let previsto = saldoInicial
  let minimo: { data: string; valor: bigint } | null = saldoInicial === null ? null : { data: hoje, valor: saldoInicial }
  let negativoEm: string | null = saldoInicial !== null && saldoInicial < ZERO ? hoje : null
  let pagar = ZERO
  let receber = ZERO
  const serie = dias.map(d => {
    pagar += d.pagar
    receber += d.receber
    if (previsto !== null) {
      previsto += d.receber - d.pagar
      if (!minimo || previsto < minimo.valor) minimo = { data: d.dia, valor: previsto }
      if (!negativoEm && previsto < ZERO) negativoEm = d.dia
    }
    return { ...d, previsto }
  })
  const semanas = Array.from({ length: Math.ceil(DIAS_CAIXA / 7) }, (_, i) => {
    const recorte = serie.slice(i * 7, (i + 1) * 7)
    return {
      inicio: recorte[0].dia,
      fim: recorte[recorte.length - 1].dia,
      pagar: recorte.reduce((soma, dia) => soma + dia.pagar, ZERO),
      receber: recorte.reduce((soma, dia) => soma + dia.receber, ZERO),
      previsto: recorte[recorte.length - 1].previsto,
    }
  })
  return { serie, semanas, pagar, receber, vencido, saldoInicial, previsto, minimo, negativoEm }
}
