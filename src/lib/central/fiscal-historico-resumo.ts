import type { ResumoRegistroFiscal } from './fiscal-registro'

type EntradaResumo = Pick<ResumoRegistroFiscal, 'criadoEm' | 'ambiente'>
const mesBrasilia = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit',
})

/** Resumo agregado do recorte em tela. Não serializa registros nem texto vindo do XML. */
export function resumirHistoricoFiscalCsv(registros: readonly EntradaResumo[]) {
  const grupos = new Map<string, number>()
  for (const registro of registros) {
    const data = new Date(registro.criadoEm)
    if (!Number.isFinite(data.getTime())) continue
    const partes = mesBrasilia.formatToParts(data)
    const ano = partes.find(p => p.type === 'year')?.value
    const mes = partes.find(p => p.type === 'month')?.value
    if (!ano || !mes) continue
    const ambiente = registro.ambiente === '2' ? 'Homologação' : registro.ambiente === '1' ? 'Produção indicada' : 'Não informado'
    const chave = ano + '-' + mes + ';' + ambiente
    grupos.set(chave, (grupos.get(chave) ?? 0) + 1)
  }
  return ['mes;ambiente;conferencias', ...[...grupos.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([g, contagem]) => g + ';' + contagem)].join('\r\n') + '\r\n'
}
