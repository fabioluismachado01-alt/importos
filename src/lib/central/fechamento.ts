import * as XLSX from 'xlsx'
import type { ContaContabil } from './plano-contas'

export const ABAS_FECHAMENTO = [
  'Identificação', 'Fluxo Financeiro', 'Resumo do Mês', 'Banco Inter', 'Banco Bradesco',
  'Caixa Interno', 'Cartão de Crédito', 'Tarifas Mercado Livre', 'Cofrinho Mercado Pago', 'Plano de Contas',
] as const

export type BancoFechamento = { id: string; nome: string; banco: string; tipo: string }
export type LinhaFechamento = {
  contaId: string; data: string; centavos: bigint; tipo: string; descricao: string; contraparte?: string;
  contasContabeis?: { debito: ContaContabil; credito: ContaContabil } | null;
}

export function competenciaFechamento(valor: string | null) {
  const m = /^(20\d\d)-(0[1-9]|1[0-2])$/.exec(valor ?? '')
  if (!m) return null
  const inicio = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 1))
  const fim = new Date(Date.UTC(Number(m[1]), Number(m[2]), 1))
  return { competencia: m[0], inicio, fim }
}

const detalhe = ['Data', 'Histórico', 'D/C', 'Valor (R$)', 'Conta DÉBITO', 'Conta CRÉDITO', 'Natureza',
  'Contato / Fornecedor', 'CNPJ / CPF', 'Nota fiscal', 'Nº doc (Tiny)', 'Observação para a contabilidade']

function reais(c: bigint) {
  if (!Number.isSafeInteger(Number(c))) throw new RangeError('Valor excede a precisão da planilha')
  return Number(c) / 100
}

function add(w: XLSX.WorkBook, nome: string, linhas: (string | number)[][], widths: number[]) {
  const ws = XLSX.utils.aoa_to_sheet(linhas)
  ws['!cols'] = widths.map(wch => ({ wch }))
  XLSX.utils.book_append_sheet(w, ws, nome)
}

export function criarRascunhoAgilize(competencia: string, contas: BancoFechamento[], linhas: LinhaFechamento[], plano: ContaContabil[] = []) {
  const w = XLSX.utils.book_new()
  const porConta = new Map<string, LinhaFechamento[]>()
  for (const l of linhas) {
    const grupo = porConta.get(l.contaId)
    if (grupo) grupo.push(l)
    else porConta.set(l.contaId, [l])
  }
  const soma = (ls: LinhaFechamento[], direcao: number) => ls.reduce((acc, l) =>
    (direcao > 0 ? l.centavos > BigInt(0) : l.centavos < BigInt(0)) ? acc + l.centavos : acc, BigInt(0))
  const naoClassificados = linhas.filter(l => l.tipo !== 'Transferência interna' && !l.contasContabeis).length
  const ordem = [...linhas].sort((a, b) => a.data.localeCompare(b.data))
  add(w, ABAS_FECHAMENTO[0], [
    ['RASCUNHO — NÃO ENVIAR SEM CONFERÊNCIA'], ['Competência', competencia],
    ['Origem', 'Movimentos registrados na Central do Importador'],
    ['Movimentos sem classificação (exceto transferências internas)', naoClassificados],
    ['Pendências', 'Bater com o Tiny e extratos oficiais; completar cartões, taxas, estoque e documentos'],
  ], [22, 84])
  add(w, ABAS_FECHAMENTO[1], [
    ['Movimento', 'Tratamento'], ['Transferência interna', 'Registrada nos dois lados; não é receita nem despesa'],
    ['Baixa vinculada', 'Somente baixas que atualizaram uma conta entram no caixa'],
    ['Rendimento', 'Somente rendimentos registrados manualmente'],
    ['Saldo', 'Mostra variação pelos movimentos exportados. Não certifica saldo bancário de abertura ou fechamento.'],
  ], [27, 105])
  add(w, ABAS_FECHAMENTO[2], [
    ['Conta', 'Código contábil', 'Nº de lançamentos', 'Entradas (R$)', 'Saídas (R$)', 'Variação do saldo (R$)'],
    ...contas.map(c => {
      const m = porConta.get(c.id) ?? []
      const e = soma(m, 1), s = soma(m, -1)
      return [c.nome, '', m.length, reais(e), reais(-s), reais(e+s)]
    }),
    ['Total da movimentação registrada', '', linhas.length, reais(soma(linhas,1)), reais(-soma(linhas,-1)), reais(soma(linhas,1)+soma(linhas,-1))],
  ], [40, 23, 20, 18, 18, 27])
  const bradesco = new Set(contas.filter(c => c.banco === 'BRADESCO' && c.tipo === 'CORRENTE').map(c => c.id))
  const inter = new Set(contas.filter(c => c.banco === 'INTER' && c.tipo === 'CORRENTE').map(c => c.id))
  const nomes = new Map(contas.map(c => [c.id, c.nome]))
  const movimento = (l: LinhaFechamento) => [
    l.data, l.descricao, l.centavos < BigInt(0) ? 'D' : 'C', reais(l.centavos < BigInt(0) ? -l.centavos : l.centavos),
    l.contasContabeis?.debito.codigo ?? '', l.contasContabeis?.credito.codigo ?? '', l.tipo, l.contraparte ?? '', '', '', '',
    'Conta na Central: ' + (nomes.get(l.contaId) ?? 'Não identificada') + (l.tipo !== 'Transferência interna' && !l.contasContabeis ? ' · Classificação pendente' : ''),
  ]
  const larguras = [15, 42, 7, 17, 18, 18, 22, 30, 18, 18, 18, 46]
  add(w, ABAS_FECHAMENTO[3], [detalhe, ...ordem.filter(l => inter.has(l.contaId)).map(movimento)], larguras)
  add(w, ABAS_FECHAMENTO[4], [detalhe, ...ordem.filter(l => bradesco.has(l.contaId)).map(movimento)], larguras)
  add(w, ABAS_FECHAMENTO[5], [['Pendente: caixa em espécie ainda não identificado na Central.'], detalhe], larguras)
  add(w, ABAS_FECHAMENTO[6], [['Pendente: anexar e classificar a fatura do cartão.']], [72])
  add(w, ABAS_FECHAMENTO[7], [['Pendente: conferir o relatório de tarifas e as notas fiscais de serviço.']], [88])
  add(w, ABAS_FECHAMENTO[8], [['Pendente: anexar o extrato e separar aplicações, resgates e rendimentos.']], [88])
  add(w, ABAS_FECHAMENTO[9], [['Código', 'Descrição da conta', 'Situação'], ...(plano.length ? plano.map(c => [c.codigo, c.nome, 'Informado na Central']) : [['', 'Plano de contas a validar com a contabilidade', 'Pendente']])], [20, 60, 26])
  add(w, 'Investimentos e outras contas', [detalhe, ...ordem.filter(l => !inter.has(l.contaId) && !bradesco.has(l.contaId)).map(movimento)], larguras)
  return w
}
