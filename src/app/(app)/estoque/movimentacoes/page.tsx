import { randomUUID } from 'node:crypto'
import Link from 'next/link'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { alertaTabelaFinanceira, dateSql, hojeBrasilia } from '@/lib/central/contas'
import { custoEstoqueFmt } from '@/lib/central/estoque'
import { FormMovimentoEstoque } from '@/components/estoque/FormMovimentoEstoque'
import { BotaoEstorno } from '@/components/central/BotaoEstorno'
import { PainelEstoque, type DiaEstoque } from '@/components/estoque/PainelEstoque'

export const metadata = { title: 'Movimentações e inventário' }
const tipoRotulo: Record<string, string> = { ENTRADA: 'Entrada', SAIDA: 'Saída', INVENTARIO: 'Inventário', SALDO_INICIAL: 'Saldo inicial', ESTORNO: 'Estorno' }
const dataBr = (d: Date) => d.toISOString().slice(0, 10).split('-').reverse().join('/')

function gerarDias(): DiaEstoque[] {
  const hoje = dateSql(hojeBrasilia())
  return Array.from({length:7},(_,i)=>{
    const data=new Date(hoje)
    data.setUTCDate(hoje.getUTCDate()-6+i)
    return {data:data.toISOString().slice(0,10),entrada:0,saida:0}
  })
}

async function carregar(workspace_id: string, inicio: Date, fim: Date) {
  return prisma.$transaction([
    prisma.produto_catalogo.findMany({where:{workspace_id, ativo: true}, take: 301, orderBy:[{nome:'asc'},{id:'asc'}], select:{id:true,nome:true,sku_interno:true}}),
    prisma.est_lote.groupBy({ by:['produto_id'], orderBy:{produto_id:'asc'}, where:{workspace_id, saldo:{gt:0}}, _sum:{saldo:true} }),
    prisma.est_movimento.groupBy({
      by:['data'],orderBy:{data:'asc'},where:{workspace_id,data:{gte:inicio,lte:fim},variacao:{gt:0}},_sum:{variacao:true},
    }),
    prisma.est_movimento.groupBy({
      by:['data'],orderBy:{data:'asc'},where:{workspace_id,data:{gte:inicio,lte:fim},variacao:{lt:0}},_sum:{variacao:true},
    }),
    prisma.est_movimento.findMany({
      where:{workspace_id}, take:60, orderBy:[{created_at:'desc'},{id:'desc'}],
      include:{produto:{select:{nome:true,sku_interno:true}}, baixas:{select:{quantidade:true,custo_un_10000:true}}, estorno:{select:{id:true}}},
    }),
  ],{isolationLevel:'RepeatableRead'})
}

export default async function MovimentacoesEstoque() {
  const { workspaceId } = await getAuthContext()
  const cabecalho = <header>
    <p className="text-xs font-bold uppercase tracking-widest text-[#7A5E0C]">Estoque</p>
    <h1 className="mt-1 text-2xl font-bold text-marinho sm:text-3xl">Movimentações e inventário</h1>
    <p className="mt-1 text-sm text-slate-700">Controle o estoque próprio por SKU e lote. Esta tela não altera o estoque dos marketplaces.</p>
    <Link href="/estoque/inventario" className="mt-2 inline-block text-sm font-bold text-marinho underline">Conferir contagem física por CSV</Link>
  </header>
  let dados: Awaited<ReturnType<typeof carregar>>
  const dias = gerarDias()
  try { dados = await carregar(workspaceId,dateSql(dias[0].data),dateSql(dias[dias.length-1].data)) } catch (e) {
    if (!alertaTabelaFinanceira(e)) throw e
    return <div className="space-y-4">{cabecalho}<p role="status" className="rounded-xl bg-amber-50 p-4 text-amber-900">O estoque deste ambiente ainda não está habilitado para gravar movimentos.</p></div>
  }
  const [catalogo, quantidades, positivas, negativas, historico] = dados
  const quadro = new Map(dias.map(d=>[d.data,d]))
  for(const p of positivas){const d=quadro.get(p.data.toISOString().slice(0,10));if(d)d.entrada=p._sum?.variacao??0}
  for(const n of negativas){const d=quadro.get(n.data.toISOString().slice(0,10));if(d)d.saida=-(n._sum?.variacao??0)}
  const total=quantidades.reduce((s,q)=>s+(q._sum?.saldo??0),0)
  const saldo = new Map(quantidades.map(v => [v.produto_id, v._sum?.saldo ?? 0]))
  const produtos = catalogo.slice(0, 300).map(p => ({ id:p.id,nome:p.nome,sku:p.sku_interno }))
  return <div className="space-y-5 pb-6">
    <PainelEstoque dias={dias} unidades={total} skus={quantidades.length} />
    <Link href="/estoque/inventario" className="inline-block rounded-lg border border-[#E7E1D2] bg-white px-3 py-2 text-sm font-bold text-marinho">Conferir contagem física por CSV</Link>
    {catalogo.length > 300 && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Mostrando os primeiros 300 produtos ativos. A busca avançada será adicionada antes da operação completa.</p>}
    <FormMovimentoEstoque chave={randomUUID()} produtos={produtos} hoje={hojeBrasilia()} />
    <section aria-label="Saldos por produto" className="rounded-2xl border border-[#E7E1D2] bg-white p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold text-marinho">Saldo por SKU</h2><Link className="text-sm underline" href="/estoque/produtos">Abrir catálogo</Link></div>
      {!produtos.length ? <p className="mt-2 text-sm text-slate-600">Nenhum produto ativo.</p> : <ul className="mt-2 divide-y divide-slate-200">
        {produtos.map(p=><li key={p.id} className="flex justify-between gap-3 py-2 text-sm"><span>{p.sku ? p.sku+' · ' : ''}{p.nome}</span><strong className="shrink-0">{saldo.get(p.id) ?? 0} un.</strong></li>)}
      </ul>}
    </section>
    <section className="rounded-2xl border border-[#E7E1D2] bg-white p-4 sm:p-5">
      <h2 className="text-lg font-bold text-marinho">Histórico recente</h2>
      {!historico.length ? <p className="mt-2 text-sm text-slate-600">Nenhuma movimentação registrada.</p> : <ul className="mt-2 divide-y divide-slate-200">
        {historico.map(m => {
          const custo = m.baixas.reduce((acc,x)=>acc+BigInt(x.quantidade)*x.custo_un_10000,BigInt(0))
          return <li key={m.id} className="grid gap-1 py-3 text-sm sm:grid-cols-[1fr_auto]">
            <div><p className="font-semibold text-marinho">{tipoRotulo[m.tipo] ?? m.tipo} · {m.produto.nome}</p><p className="text-xs text-slate-600">{dataBr(m.data)} · {m.observacao}</p>
              {m.estorno ? <p className="text-xs font-semibold text-slate-600">Estornado</p> : m.tipo !== 'ESTORNO' && m.variacao !== 0 && <BotaoEstorno tipo="estoque" id={m.id} hoje={hojeBrasilia()} minimo={m.data.toISOString().slice(0, 10)} />}</div>
            <div><p>{m.saldo_anterior} → {m.saldo_posterior} un.</p>{m.baixas.length>0 && <p className="text-xs text-slate-600">Custo PEPS: {custoEstoqueFmt(custo)} · {m.baixas.length} lote(s)</p>}</div>
          </li>
        })}
      </ul>}
    </section>
  </div>
}
