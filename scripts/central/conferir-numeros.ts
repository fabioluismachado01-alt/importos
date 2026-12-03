// B-09 — Conferência de números (SÓ LEITURA). ARQUITETURA.md, seção 5.3.
//
// Roda contra a BASE RESTAURADA do backup (Postgres local de homologação), nunca contra
// o Supabase de produção: o script recusa hosts do Supabase. A conexão abre com
// default_transaction_read_only=on e tudo roda dentro de BEGIN READ ONLY; o script
// não tem nenhum INSERT/UPDATE/DELETE.
//
// Uso:
//   CONFERIR_DB_URL=postgresql://usuario:senha@localhost:5432/restaurada \
//     npx tsx scripts/central/conferir-numeros.ts [--ate AAAA-MM-DD] [--dias 30] [--saida arquivo.json]
//
// O que faz:
//   1. Para cada faturamento_mes, recalcula com o mesmo código do app (calcularGravacaoMes)
//      a partir dos lançamentos CONFIRMADOS e compara com as colunas gravadas (tolerância 0,005).
//   2. Soma as receitas por workspace, mês e canal.
//   3. Gera a curva ABC do ML (janela de --dias até --ate) e grava um hash do resultado.
//   4. Soma o CMV dos pedidos ML por mês (custo × quantidade) e grava um hash.
// A saída é determinística: rodar antes e depois de uma fase tem que dar o MESMO arquivo.
import pg from 'pg'
import { writeFileSync } from 'node:fs'
import {
  urlPermitida, conferirMes, receitasPorCanal, curvaABCComHash, cmvPorMes, hashEstavel,
  type MesGravado, type LinhaReceita, type PedidoCMV,
} from './conferir-numeros-lib'
import type { LancamentoDoMes } from '../../src/engines/recalculo-mes'
import type { PedidoCurvaABC, CanceladoCurvaABC } from '../../src/lib/curva-abc'

function arg(nome: string): string | undefined {
  const i = process.argv.indexOf(`--${nome}`)
  return i >= 0 ? process.argv[i + 1] : undefined
}

async function main() {
  const url = process.env.CONFERIR_DB_URL
  const permitido = urlPermitida(url)
  if (!permitido.ok) { console.error(permitido.motivo); process.exit(1) }

  const ate = arg('ate') ? new Date(`${arg('ate')}T23:59:59`) : new Date()
  const dias = Number(arg('dias') ?? 30)
  const desde = new Date(ate.getTime() - dias * 86_400_000)

  const cliente = new pg.Client({ connectionString: url, options: '-c default_transaction_read_only=on' })
  await cliente.connect()
  try {
    await cliente.query('BEGIN READ ONLY')
    const q = async <T>(sql: string, params: unknown[] = []) => (await cliente.query(sql, params)).rows as T[]

    // 1. KPIs gravados x recalculados
    const meses = await q<MesGravado>('SELECT * FROM faturamento_mes ORDER BY workspace_id, ano, mes')
    const conferencia: Record<string, unknown> = {}
    let comDiferenca = 0
    for (const fat of meses) {
      const lanc = await q<LancamentoDoMes>(
        `SELECT tipo, categoria, canal, valor, data, descricao FROM lancamento
          WHERE faturamento_id = $1 AND status = 'CONFIRMADO' ORDER BY data, id`, [fat.id])
      const [empresa] = await q<{ aliquota_simples: number }>('SELECT aliquota_simples FROM empresa WHERE workspace_id = $1', [fat.workspace_id])
      const [finConfig] = await q<{ percentual_dlr_socio: number; percentual_reinvestimento: number; formula_previdencia: string }>(
        'SELECT percentual_dlr_socio, percentual_reinvestimento, formula_previdencia FROM finance_config WHERE workspace_id = $1 AND ano = $2',
        [fat.workspace_id, fat.ano])
      const difs = conferirMes(fat, lanc, empresa ?? null, finConfig ?? null)
      if (difs.length) comDiferenca++
      conferencia[`${fat.workspace_id}|${fat.ano}-${String(fat.mes).padStart(2, '0')}`] = { lancamentos: lanc.length, diferencas: difs }
    }

    // 2. Receitas por canal
    const receitas = await q<LinhaReceita>(
      `SELECT f.workspace_id, f.ano, f.mes, l.canal, l.valor FROM lancamento l
         JOIN faturamento_mes f ON f.id = l.faturamento_id
        WHERE l.tipo = 'RECEITA' AND l.status = 'CONFIRMADO'`)

    // 3. Curva ABC por workspace
    const workspaces = await q<{ id: string }>('SELECT id FROM workspace ORDER BY id')
    const curvas: Record<string, unknown> = {}
    for (const ws of workspaces) {
      const pedidos = await q<PedidoCurvaABC>(
        `SELECT titulo, foto_url, sku, ml_item_id, quantidade, valor_venda, tarifa, frete_vendedor, custo_produto
           FROM ml_pedido WHERE workspace_id = $1 AND status <> 'cancelled' AND data_compra >= $2 AND data_compra <= $3
          ORDER BY id`, [ws.id, desde, ate])
      const cancelados = await q<CanceladoCurvaABC>(
        `SELECT sku, ml_item_id FROM ml_pedido WHERE workspace_id = $1 AND status = 'cancelled' AND data_compra >= $2 AND data_compra <= $3
          ORDER BY id`, [ws.id, desde, ate])
      if (pedidos.length || cancelados.length) curvas[ws.id] = curvaABCComHash(pedidos, cancelados)
    }

    // 4. CMV dos pedidos ML por mês
    const pedCmv = await q<PedidoCMV>(
      `SELECT workspace_id, data_compra, custo_produto, quantidade FROM ml_pedido WHERE status <> 'cancelled'`)
    const cmv = cmvPorMes(pedCmv)

    await cliente.query('ROLLBACK')

    const saida = {
      parametros: { ate: ate.toISOString().slice(0, 10), dias },
      resumo: { meses: meses.length, mesesComDiferenca: comDiferenca },
      conferenciaKPIs: conferencia,
      receitasPorCanal: receitasPorCanal(receitas),
      curvaABC: curvas,
      cmvPedidosML: { porMes: cmv, hash: hashEstavel(cmv) },
    }
    const json = JSON.stringify(saida, null, 2)
    const destino = arg('saida')
    if (destino) writeFileSync(destino, json)
    else console.log(json)
    console.error(`[conferir-numeros] ${meses.length} meses, ${comDiferenca} com diferença. Hash geral: ${hashEstavel(saida)}`)
  } finally {
    await cliente.end()
  }
}

main().catch((e) => { console.error('[conferir-numeros] falhou:', e instanceof Error ? e.message : e); process.exit(1) })
