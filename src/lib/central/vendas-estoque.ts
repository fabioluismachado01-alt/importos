import { parse } from 'csv-parse/sync'

const campos = ['canal', 'pedido', 'item', 'sku', 'quantidade', 'logistica', 'status', 'data']
const canais = new Set(['MERCADO_LIVRE', 'SHOPEE', 'AMAZON', 'MAGALU', 'TIKTOK', 'CASAS_BAHIA'])
const elegiveis = new Set(['PAGO', 'ENVIADO', 'ENTREGUE'])
const demais = new Set(['PENDENTE', 'CANCELADO', 'DEVOLVIDO', 'ESTORNADO'])
export const modeloCsvEstoque = campos.join(';') + '\nMERCADO_LIVRE;EXEMPLO-01;1;SKU-FICTICIO;2;PROPRIO;ENVIADO;AAAA-MM-DD'

export type VendaEstoque = {
  canal: string; pedido: string; item: string; sku: string; quantidade: number; data: string
  logistica: 'PROPRIO' | 'FULL'; status: string; apta: boolean
}

export function lerVendasEstoque(csv: string, hoje: string): VendaEstoque[] {
  if (!csv.trim() || csv.length > 100_000) throw new RangeError('Use um CSV de até 100 KB.')
  let linhas: string[][]
  try { linhas = parse(csv, { bom: true, delimiter: ';', trim: true, skip_empty_lines: true, relax_column_count: false, max_record_size: 1400 }) }
  catch { throw new RangeError('CSV inválido. Use o cabeçalho do modelo e separe colunas por ponto e vírgula.') }
  if (linhas.length < 2 || linhas.length > 101 || linhas[0].map(v=>v.toLowerCase()).join(';') !== campos.join(';')) {
    throw new RangeError('Use o cabeçalho do modelo e de 1 a 100 itens por envio.')
  }
  const chaves = new Set<string>()
  return linhas.slice(1).map(([canal,pedido,item,sku,qt,logistica,status,data],i) => {
    const erro = () => new RangeError('Confira os campos da linha ' + (i+2) + '.')
    canal=canal.toUpperCase(); logistica=logistica.toUpperCase(); status=status.toUpperCase()
    const instante = new Date(data + 'T00:00:00.000Z')
    if (!canais.has(canal) || !/^[A-Za-z0-9._:/-]{1,80}$/.test(pedido) || !/^[A-Za-z0-9._:/-]{1,80}$/.test(item) ||
        !sku || sku.length>100 || !/^[1-9]\d{0,5}$/.test(qt) || (logistica!=='PROPRIO' && logistica!=='FULL') ||
        (!elegiveis.has(status) && !demais.has(status)) || !/^20\d\d-\d\d-\d\d$/.test(data) ||
        !Number.isFinite(instante.getTime()) || instante.toISOString().slice(0,10)!==data || data>hoje) throw erro()
    const chave = JSON.stringify([canal,pedido,item])
    if(chaves.has(chave))throw new RangeError('Pedido e item repetidos no mesmo arquivo, linha '+(i+2)+'.')
    chaves.add(chave)
    return {canal,pedido,item,sku,quantidade:Number(qt),logistica,status,data,apta:logistica==='PROPRIO'&&elegiveis.has(status)}
  })
}

export type LoteSimulado = { produto_id: string; data_entrada: string; saldo: number }

/**
 * Consome os lotes (já em ordem PEPS) só com o que existia na data da venda, na ordem das linhas,
 * do mesmo jeito que a gravação fará. Devolve false se não houver saldo naquela data.
 */
export function consumirNaData(lotes: LoteSimulado[], produtoId: string, data: string, quantidade: number) {
  const elegiveis = lotes.filter(l => l.produto_id === produtoId && l.data_entrada <= data && l.saldo > 0)
  if (elegiveis.reduce((s, l) => s + l.saldo, 0) < quantidade) return false
  let restante = quantidade
  for (const l of elegiveis) {
    const n = Math.min(l.saldo, restante)
    l.saldo -= n
    restante -= n
    if (!restante) break
  }
  return true
}

/**
 * Uma linha bloqueada (SKU sem cadastro, duplicado, sem saldo na data, item alterado) não trava o
 * arquivo: as aptas são baixadas e as bloqueadas ficam listadas para ajuste.
 */
export function resumoPlanoVendas(linhas: { resultado: string }[]) {
  const aptas = linhas.filter(l => l.resultado === 'APTA').length
  const bloqueadas = linhas.filter(l => l.resultado === 'BLOQUEADA').length
  const mensagem = !aptas
    ? 'Nenhuma baixa pode ser confirmada com esta prévia.'
    : 'Prévia pronta: ' + aptas + ' baixa(s) apta(s)' + (bloqueadas ? '; ' + bloqueadas + ' linha(s) bloqueada(s) ficam de fora.' : '.') + ' Nada foi gravado.'
  return { aptas, bloqueadas, confirmavel: aptas > 0, mensagem }
}

export function mensagemBaixasGravadas(gravadas: number, bloqueadas: number) {
  const base = gravadas === 0 ? 'Nenhuma nova baixa: os itens já foram registrados ou ignorados.' : gravadas === 1 ? '1 item baixado no estoque próprio.' : gravadas + ' itens baixados no estoque próprio.'
  return bloqueadas ? base + ' ' + bloqueadas + ' linha(s) bloqueada(s) não foram baixadas; veja a lista.' : base
}

export type PreviaVenda = VendaEstoque & { resultado: 'APTA' | 'FULL' | 'STATUS' | 'JÁ REGISTRADA' | 'BLOQUEADA'; detalhe: string; skuBloqueio?: 'AUSENTE'; skuSugerido?: string }
export type ResultadoVendasEstoque = { ok: boolean; mensagem: string; linhas?: PreviaVenda[]; confirmavel?: boolean; csv?: string }
