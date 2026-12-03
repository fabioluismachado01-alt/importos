import { z } from 'zod'

export const ETAPAS_IMPORTACAO = [
  {id:'planejamento', titulo:'Planejamento e viabilidade'},
  {id:'documentos', titulo:'Documentação e embarque'},
  {id:'transito', titulo:'Chegada da carga'},
  {id:'desembaraco', titulo:'Desembaraço e entrega'},
  {id:'recebimento', titulo:'Recebimento e rateio'},
] as const
const ids = ['planejamento','documentos','transito','desembaraco','recebimento'] as const
export type EtapaImportacao = typeof ids[number]
export const LIMITE_OPERACOES = 30
const dia = z.string().refine(v => {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(v)) return false
  const d = new Date(v+'T00:00:00Z')
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === v
})
const texto = (max:number) => z.string().trim().min(2).max(max).refine(v => !/[\x00-\x1f\x7f]/.test(v))
const marco = z.object({ titulo:texto(100), data:dia })
const registro = z.object({
  id: z.uuid(),
  referencia: texto(70),
  modalidade: z.enum(['MARITIMA','AEREA','SIMPLIFICADA']),
  feitas: z.array(z.enum(ids)).max(ids.length).refine(v => new Set(v).size === v.length),
  marco: marco.nullable(),
})
export type OperacaoImportacao = z.infer<typeof registro>
export type ModalidadeOperacao = OperacaoImportacao['modalidade']
const lista = z.array(registro).max(LIMITE_OPERACOES).refine(v => new Set(v.map(x => x.id)).size === v.length && new Set(v.map(x => x.referencia.toLocaleLowerCase('pt-BR'))).size === v.length)

export function lerOperacoesImportacao(raw:string|null) {
  if (raw === null) return []
  if (raw.length > 40_000) throw new Error('Os registros locais excedem o limite.')
  try { return lista.parse(JSON.parse(raw)) }
  catch { throw new Error('Não foi possível ler os registros locais. O painel não alterou os dados salvos.') }
}

export function salvarOperacaoImportacao(atuais:readonly OperacaoImportacao[], entrada:unknown) {
  const nova = registro.safeParse(entrada)
  if (!nova.success) throw new Error('Confira a referência, a modalidade e a data. Preencha nome e data juntos para criar um marco.')
  const op = nova.data
  if (atuais.some(x => x.id !== op.id && x.referencia.toLocaleLowerCase('pt-BR') === op.referencia.toLocaleLowerCase('pt-BR'))) throw new Error('Já existe uma operação com essa referência.')
  if (atuais.some(x => x.id === op.id)) return atuais.map(x => x.id === op.id ? op : x)
  if (atuais.length >= LIMITE_OPERACOES) throw new Error('Este navegador já tem 30 operações.')
  return [op, ...atuais]
}

export function resumoOperacao(o:OperacaoImportacao, hoje:string) {
  const proxima = ETAPAS_IMPORTACAO.find(etapa => !o.feitas.includes(etapa.id))
  return { proxima, progresso:o.feitas.length, concluida:!proxima, atrasada:Boolean(proxima && o.marco && o.marco.data < hoje), hoje:Boolean(proxima && o.marco && o.marco.data === hoje) }
}
