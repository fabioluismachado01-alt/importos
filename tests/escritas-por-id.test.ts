// Revisor 5 (estático): nenhum update/delete/upsert do Prisma em src/actions, src/app/api e
// src/lib pode filtrar por id sem workspace_id, a não ser que o id já tenha sido conferido
// contra o workspace da sessão (lista de exceções justificadas abaixo, por arquivo#função#modelo.operação).
import { describe, it, expect } from 'vitest'
import { join } from 'node:path'
import { arquivosTs, escritasPrisma } from './helpers/fonte-ts'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'

const raiz = join(__dirname, '..')
const escritas = ['src/actions', 'src/app/api', 'src/lib'].flatMap((d) => arquivosTs(join(raiz, d))).flatMap((f) => escritasPrisma(f, raiz))

// where que identifica registro por id (ou lista de ids) sem filtrar o workspace
const PorId = /\bwhere: \{ ?(?:[^{}]*[,{] ?)?id(?::|\s*[,}])/
const semWorkspace = (w: string) => !/workspace_id/.test(w)

const JA_CONFERIDO = 'o id veio de findFirst/findUnique filtrado pelo workspace da sessão logo antes'
const EXCECOES: Record<string, string> = {
  'src/actions/cmv.ts#recalcularCMVMesML#lancamento.update': 'lançamento lido pelo faturamento_id de um mês buscado por workspace_id_ano_mes',
  'src/actions/config.ts#upsertAliquota#faturamento_mes.update': JA_CONFERIDO,
  'src/actions/config.ts#deleteDespesaFixa#despesa_fixa_template.delete': JA_CONFERIDO,
  'src/actions/config.ts#reordenarDespesasFixas#despesa_fixa_template.update': JA_CONFERIDO,
  'src/actions/config.ts#saveCanal#canal.update': JA_CONFERIDO,
  'src/actions/config.ts#deleteCanal#canal.delete': JA_CONFERIDO,
  'src/actions/finance.ts#recalcularMes#faturamento_mes.update': 'exigirWorkspaceDaSessao + findFirst com workspace_id no início da função',
  'src/actions/finance.ts#configurarMes#faturamento_mes.update': 'mês buscado por workspace_id_ano_mes',
  'src/actions/finance.ts#_replicarFixasParaMes#lancamento.update': 'lançamento lido pelo faturamento_id do mês do workspace',
  'src/actions/finance.ts#configurarRetiradaMes#faturamento_mes.update': 'mês buscado por workspace_id_ano_mes',
  'src/actions/finance.ts#removeLancamento#lancamento.delete': 'findFirst confere faturamento.workspace_id antes',
  'src/actions/finance.ts#editarLancamento#lancamento.update': 'findFirst confere faturamento.workspace_id antes',
  'src/actions/finance.ts#deleteDespesaFixaTemplate#despesa_fixa_template.delete': JA_CONFERIDO,
  'src/actions/finance.ts#reajustarDespesaFixa#despesa_fixa_template.update': JA_CONFERIDO,
  'src/actions/finance.ts#reajustarDespesaFixa#lancamento.updateMany': 'ids vindos de meses filtrados por workspace_id',
  'src/actions/produtos.ts#corrigirSkuAzulATS6#produto_catalogo.update': JA_CONFERIDO,
  'src/actions/produtos.ts#atualizarCustoDesdeData#produto_catalogo.update': JA_CONFERIDO,
  'src/actions/rateio.ts#propagarCustoRetroativo#lancamento.update': 'lançamento lido pelo faturamento_id do mês do workspace',
  'src/actions/rateio.ts#aplicarCustosRateio#rateio.update': JA_CONFERIDO,
  'src/actions/rateio.ts#deletarRateio#rateio.delete': JA_CONFERIDO,
  'src/actions/salvar-analise-amazon.ts#salvarAnaliseAmazon#faturamento_mes.update': 'mês buscado/criado por workspace_id_ano_mes',
  'src/actions/salvar-analise-ml.ts#salvarAnaliseML#faturamento_mes.update': 'mês buscado/criado por workspace_id_ano_mes',
  'src/actions/salvar-analise-magalu.ts#salvarAnaliseMagalu#faturamento_mes.update': 'mês buscado/criado por workspace_id_ano_mes',
  'src/actions/salvar-analise-shopee.ts#salvarAnaliseShopee#faturamento_mes.update': 'mês buscado/criado por workspace_id_ano_mes',
  'src/actions/salvar-analise-tiktok.ts#salvarAnaliseTiktok#faturamento_mes.update': 'mês buscado/criado por workspace_id_ano_mes',
  'src/app/api/importar-planilha/route.ts#POST#faturamento_mes.update': 'mês buscado/criado por workspace_id_ano_mes da sessão',
  'src/app/api/importar-relatorio/route.ts#POST#faturamento_mes.update': 'mês buscado/criado por workspace_id_ano_mes da sessão',
  'src/app/api/ml-proxy/route.ts#getToken#ml_conexao.update': 'conexão buscada com workspace_id do usuário',
  'src/lib/ml-server.ts#getTokenValido#ml_conexao.update': 'findFirst com id + workspace_id logo antes',
  'src/lib/ml-server.ts#runAutoSyncInterno#ml_conexao.update': 'job interno do cron (sem sessão), id vindo da própria lista de conexões',
}

const chave = (e: { arquivo: string; funcao: string; modelo: string; operacao: string }) => `${e.arquivo}#${e.funcao}#${e.modelo}.${e.operacao}`

describe('escritas do Prisma por id filtram o workspace (Revisor 5)', () => {
  const suspeitas = escritas.filter((e) => PorId.test(e.where) && semWorkspace(e.where))

  it('encontra as escritas', () => {
    expect(escritas.length).toBeGreaterThan(50)
  })

  it('toda escrita por id sem workspace_id está nas exceções justificadas', () => {
    const fora = suspeitas.filter((e) => !(chave(e) in EXCECOES)).map((e) => `${chave(e)} (linha ${e.linha}): ${e.where}`)
    expect(fora).toEqual([])
  })

  it('a lista de exceções não tem entrada velha', () => {
    const atuais = new Set(suspeitas.map(chave))
    expect(Object.keys(EXCECOES).filter((k) => !atuais.has(k))).toEqual([])
  })

  it('o detector pega os padrões perigosos', () => {
    expect(PorId.test('where: { id: data.id }')).toBe(true)
    expect(PorId.test('where: { id }')).toBe(true)
    expect(PorId.test('where: { id: { in: ids } }')).toBe(true)
    expect(PorId.test('where: { status: 1, id: x }')).toBe(true)
    expect(PorId.test('where: { faturamento_id: x }')).toBe(false)
    expect(PorId.test('where: { conexao_id: x }')).toBe(false)
  })

  it('reconhece qualquer cliente: prisma, tx, db, this.prisma', () => {
    const dir = mkdtempSync(join(tmpdir(), 'escritas-'))
    try {
      const f = join(dir, 'x.ts')
      writeFileSync(f, `async function a(tx: any, db: any) {
  await tx.rateio.update({ where: { id: x }, data: {} })
  await db.fornecedor.delete({ where: { id } })
  await this.prisma.canal.upsert({ where: { id: y }, create: {}, update: {} })
  await prisma.canal.updateMany({ where: { id: z, workspace_id: w }, data: {} })
  url.searchParams.delete('a')
}`)
      const achadas = escritasPrisma(f, dir).filter((e) => PorId.test(e.where) && semWorkspace(e.where)).map((e) => `${e.modelo}.${e.operacao}`)
      expect(achadas).toEqual(['rateio.update', 'fornecedor.delete', 'canal.upsert'])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
