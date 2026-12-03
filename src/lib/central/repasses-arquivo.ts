import { parse } from 'csv-parse/browser/esm/sync'
import { CANAIS_PEDIDOS_ARQUIVO, LIMITE_CSV_PEDIDOS, type CanalPedidoArquivo } from './pedidos-arquivo'

const CAB = ['canal', 'pedido', 'bruto', 'taxas', 'frete', 'estornos', 'outros_debitos', 'creditos', 'recebido'] as const
const ZERO = BigInt(0)
export const LIMITE_REPASSES = 500
export const MODELO_REPASSES = CAB.join(';') + '\n' +
  'SHOPEE;000123;100,00;12,00;5,00;0,00;0,00;0,00;83,00\n' +
  'AMAZON;000124;200,00;20,00;0,00;20,00;0,00;5,00;160,00\n' +
  'MAGALU;000125;50,00;7,00;0,00;0,00;0,00;0,00;\n'
export type StatusRepasse = 'PENDENTE' | 'CONFERE' | 'DIVERGENTE'
export type RepasseArquivo = {
  canal: CanalPedidoArquivo
  pedido: string
  bruto: bigint
  taxas: bigint
  frete: bigint
  estornos: bigint
  outrosDebitos: bigint
  creditos: bigint
  previsto: bigint
  recebido: bigint | null
  diferenca: bigint | null
  status: StatusRepasse
}

function centavos(valor: string, campo: string, linha: number, aceitaNegativo = false) {
  const formato = aceitaNegativo ? /^-?\d{1,10}(?:,\d{1,2})?$/ : /^\d{1,10}(?:,\d{1,2})?$/
  if (!formato.test(valor)) throw new RangeError('Valor inválido em '+campo+' na linha '+linha+'. Use reais com vírgula e sem pontos.')
  const [reais, fracao = ''] = valor.replace(/^-/, '').split(',')
  const total = BigInt(reais) * BigInt(100) + BigInt(fracao.padEnd(2, '0'))
  return valor.startsWith('-') ? -total : total
}

export function lerRepassesArquivo(texto: string) {
  if (!texto.trim() || new TextEncoder().encode(texto).length > LIMITE_CSV_PEDIDOS) throw new RangeError('Use um CSV UTF-8 não vazio de até 100 KB.')
  type Linha = { record: string[]; info: { lines: number } }
  let linhas: Linha[]
  try {
    linhas = parse(texto,{delimiter:';',bom:true,trim:true,skip_empty_lines:true,relax_column_count:false,max_record_size:600,info:true}) as unknown as Linha[]
  } catch { throw new RangeError('CSV inválido. Confira o ponto e vírgula, as aspas e o número de colunas.') }
  const cab = linhas[0]?.record ?? []
  if (cab.length !== CAB.length || cab.some((v,i) => v.toLowerCase() !== CAB[i])) throw new RangeError('Use os mesmos cabeçalhos e a mesma ordem do modelo de repasses.')
  if (linhas.length < 2 || linhas.length > LIMITE_REPASSES + 1) throw new RangeError('O arquivo precisa ter de 1 a 500 pedidos.')
  const chaves = new Set<string>()
  const pedidos: RepasseArquivo[] = linhas.slice(1).map(({record: [nome,pedido,vBruto,vTaxas,vFrete,vEstornos,vOutros,vCreditos,vRecebido],info:{lines:linha}}) => {
    const canal = CANAIS_PEDIDOS_ARQUIVO.find(c => c === nome.toUpperCase())
    if (!canal || !/^[A-Za-z0-9._:/-]{1,80}$/.test(pedido)) throw new RangeError('Confira o canal e o número do pedido na linha '+linha+'.')
    const chave = JSON.stringify([canal,pedido])
    if (chaves.has(chave)) throw new RangeError('Pedido repetido no mesmo canal na linha '+linha+'. Consolide as parcelas antes de importar.')
    chaves.add(chave)
    const bruto=centavos(vBruto,'bruto',linha), taxas=centavos(vTaxas,'taxas',linha)
    const frete=centavos(vFrete,'frete',linha), estornos=centavos(vEstornos,'estornos',linha)
    const outrosDebitos=centavos(vOutros,'outros débitos',linha), creditos=centavos(vCreditos,'créditos',linha)
    const previsto = bruto - taxas - frete - estornos - outrosDebitos + creditos
    const recebido = vRecebido === '' ? null : centavos(vRecebido,'recebido',linha,true)
    const diferenca = recebido === null ? null : recebido - previsto
    const status = diferenca === null ? 'PENDENTE' : diferenca === ZERO ? 'CONFERE' : 'DIVERGENTE'
    return {canal,pedido,bruto,taxas,frete,estornos,outrosDebitos,creditos,previsto,recebido,diferenca,status}
  })
  const totais = { previstoComparavel:ZERO, recebidoInformado:ZERO, previstoPendente:ZERO, diferencaLiquida:ZERO, divergenciaAbsoluta:ZERO, divergentes:0, pendentes:0, conferem:0 }
  for (const p of pedidos) {
    if (p.recebido === null || p.diferenca === null) {
      totais.pendentes++
      totais.previstoPendente += p.previsto
    } else {
      totais.previstoComparavel += p.previsto
      totais.recebidoInformado += p.recebido
      totais.diferencaLiquida += p.diferenca
      totais.divergenciaAbsoluta += p.diferenca < ZERO ? -p.diferenca : p.diferenca
      if (p.status === 'DIVERGENTE') totais.divergentes++
      else totais.conferem++
    }
  }
  return {pedidos,totais}
}
