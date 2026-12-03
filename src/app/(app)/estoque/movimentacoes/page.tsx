import { randomUUID } from 'node:crypto'
import Link from 'next/link'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { alertaTabelaFinanceira, dateSql, hojeBrasilia } from '@/lib/central/contas'
import { custoEstoqueFmt } from '@/lib/central/estoque'
import { FormMovimentoEstoque } from '@/components/estoque/FormMovimentoEstoque'
import { BotaoEstorno } from '@/components/central/BotaoEstorno'
import { PainelEstoque, type DiaEstoque } from '@/components/estoque/PainelEstoque'
import { Nome, Valor } from '@/components/privacidade/Privacidade'
import { Quantidade } from '@/components/central/Numeros'
import { Aviso, BotaoLink, CabecalhoTela, Cartao, FOCO_CLARO, Selo, TabelaERP } from '@/components/central/ui'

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
  const cabecalho = <CabecalhoTela area="Estoque" titulo="Movimentações e inventário"
    descricao="Controle o estoque próprio por SKU e lote. Esta tela não altera o estoque dos marketplaces."
    acoes={<BotaoLink href="/estoque/inventario">Conferir contagem física</BotaoLink>} />
  let dados: Awaited<ReturnType<typeof carregar>>
  const dias = gerarDias()
  try { dados = await carregar(workspaceId,dateSql(dias[0].data),dateSql(dias[dias.length-1].data)) } catch (e) {
    if (!alertaTabelaFinanceira(e)) throw e
    return <div className="space-y-4">{cabecalho}<Aviso>O estoque deste ambiente ainda não está habilitado para gravar movimentos.</Aviso></div>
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
    {catalogo.length > 300 && <Aviso>Mostrando os primeiros 300 produtos ativos. A busca avançada entra antes da operação completa.</Aviso>}
    <FormMovimentoEstoque chave={randomUUID()} produtos={produtos} hoje={hojeBrasilia()} />
    <Cartao titulo="Saldo por SKU" acoes={<Link className={'text-sm font-semibold text-[#0B1F3A] underline ' + FOCO_CLARO} href="/estoque/produtos">Abrir catálogo</Link>}>
      {!produtos.length ? <p className="text-sm text-[#5B6472]">Nenhum produto ativo. Cadastre no catálogo.</p> : (
        <TabelaERP rotulo="Saldo por SKU" alturaMax="28rem">
          <thead><tr><th>SKU</th><th>Produto</th><th className="n">Saldo (un.)</th></tr></thead>
          <tbody>{produtos.map(p => <tr key={p.id}>
            <td className="num whitespace-nowrap">{p.sku || '—'}</td>
            <td className="min-w-[12rem]"><Nome>{p.nome}</Nome></td>
            <td className="n"><Quantidade valor={saldo.get(p.id) ?? 0} /></td>
          </tr>)}</tbody>
          <tfoot><tr><td colSpan={2}>Total</td><td className="n"><Quantidade valor={total} /></td></tr></tfoot>
        </TabelaERP>
      )}
    </Cartao>
    <Cartao titulo="Histórico recente" descricao="Últimos 60 movimentos.">
      {!historico.length ? <p className="text-sm text-[#5B6472]">Nenhuma movimentação registrada.</p> : (
        <TabelaERP rotulo="Histórico recente de estoque" alturaMax="32rem">
          <thead><tr><th>Data</th><th>Tipo</th><th>Produto</th><th>Observação</th><th className="n">Saldo antes</th><th className="n">Saldo depois</th><th className="n">Custo PEPS</th><th>Estorno</th></tr></thead>
          <tbody>{historico.map(m => {
            const custo = m.baixas.reduce((acc, x) => acc + BigInt(x.quantidade) * x.custo_un_10000, BigInt(0))
            return <tr key={m.id}>
              <td className="num whitespace-nowrap">{dataBr(m.data)}</td>
              <td><Selo tom={m.tipo === 'ENTRADA' || m.tipo === 'SALDO_INICIAL' ? 'positivo' : m.tipo === 'SAIDA' ? 'negativo' : 'neutro'}>{tipoRotulo[m.tipo] ?? m.tipo}</Selo></td>
              <td className="min-w-[10rem]"><Nome>{m.produto.nome}</Nome></td>
              <td className="min-w-[8rem] text-xs text-[#3B4656]">{m.observacao || '—'}</td>
              <td className="n">{m.saldo_anterior}</td>
              <td className="n">{m.saldo_posterior}</td>
              <td className="n">{m.baixas.length > 0 ? <><Valor>{custoEstoqueFmt(custo)}</Valor><span className="block font-sans text-[11px] font-normal text-[#5B6472]">{m.baixas.length} lote(s)</span></> : '—'}</td>
              <td>{m.estorno ? <Selo>Estornado</Selo> : m.tipo !== 'ESTORNO' && m.variacao !== 0 && <BotaoEstorno tipo="estoque" id={m.id} hoje={hojeBrasilia()} minimo={m.data.toISOString().slice(0, 10)} />}</td>
            </tr>
          })}</tbody>
        </TabelaERP>
      )}
    </Cartao>
  </div>
}
