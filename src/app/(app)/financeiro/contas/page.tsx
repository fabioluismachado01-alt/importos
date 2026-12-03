import { randomUUID } from 'node:crypto'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { alertaTabelaFinanceira, dateSql, diaIso, hojeBrasilia } from '@/lib/central/contas'
import { BaixarParcela, FormContaCentral, ReabrirParcelaSemConta } from '@/components/financeiro/FormContaCentral'
import { Nome } from '@/components/privacidade/Privacidade'
import { Dinheiro, Quantidade } from '@/components/central/Numeros'
import { Aviso, BotaoLink, CabecalhoTela, Cartao, FOCO_CLARO, GradeKpi, KpiCockpit, PainelCockpit, Selo, TabelaERP } from '@/components/central/ui'

export const metadata = { title: 'Contas a pagar e receber' }
const LIMITE = 150

async function bancosDoEspaco(workspace_id: string) {
  try {
    return await prisma.fin_caixa.findMany({ where: { workspace_id }, orderBy: { nome: 'asc' }, select: { id: true, nome: true } })
  } catch (erro) {
    if (alertaTabelaFinanceira(erro)) return []
    throw erro
  }
}

function dataBr(data: Date) {
  return data.toISOString().slice(0, 10).split('-').reverse().join('/')
}

async function carregar(workspace_id: string) {
  const abertas = { workspace_id, liquidada_em: null }
  return prisma.$transaction([
    prisma.fin_parcela.findMany({
      where: { workspace_id },
      orderBy: [{ liquidada_em: { sort: 'asc', nulls: 'first' } }, { vencimento: 'asc' }, { id: 'asc' }],
      take: LIMITE + 1,
      include: { conta: { select: { tipo: true, descricao: true, contraparte: true, categoria: true } } },
    }),
    prisma.fin_parcela.aggregate({ where: { ...abertas, conta: { tipo: 'PAGAR' } }, _sum: { valor_centavos: true } }),
    prisma.fin_parcela.aggregate({ where: { ...abertas, conta: { tipo: 'RECEBER' } }, _sum: { valor_centavos: true } }),
  ])
}

async function baixasReabriveis(workspace_id: string, ids: string[]) {
  if (!ids.length) return new Map<string, number>()
  try {
    const parcelas = await prisma.fin_parcela.findMany({
      where: {
        id: { in: ids }, workspace_id, liquidada_em: { not: null },
        movimentos: { none: { estorno_de_id: null, estorno: { is: null } } },
        conciliacoes: { none: { fitid_ativo: { not: null } } },
      },
      select: { id: true, _count: { select: { reaberturas: true } } },
    })
    return new Map(parcelas.map(p => [p.id, p._count.reaberturas]))
  } catch (erro) {
    // A tela de contas continua funcionando antes da migração aditiva da trilha.
    if (alertaTabelaFinanceira(erro) || (typeof erro === 'object' && erro !== null && 'code' in erro && erro.code === 'P2022')) {
      return new Map<string, number>()
    }
    throw erro
  }
}

export default async function ContasCentralPage() {
  const { workspaceId } = await getAuthContext()
  const hoje = hojeBrasilia()
  const cabecalho = <CabecalhoTela area="Financeiro" titulo="Contas a pagar e receber"
    descricao="Parcelas e vencimentos. A baixa pode atualizar o saldo interno, mas não movimenta dinheiro no banco."
    acoes={<><BotaoLink href="/financeiro/projecao">Caixa de 30 dias</BotaoLink><BotaoLink href="/financeiro/ofx">Conciliar OFX</BotaoLink></>} />

  let resultado: Awaited<ReturnType<typeof carregar>>
  try { resultado = await carregar(workspaceId) } catch (erro) {
    if (!alertaTabelaFinanceira(erro)) throw erro
    return <div className="space-y-4">{cabecalho}<Aviso>O Financeiro ainda aguarda a configuração do banco deste ambiente. Nenhuma conta foi gravada.</Aviso></div>
  }

  const [parcelas, pagar, receber] = resultado
  const visiveis = parcelas.slice(0, LIMITE)
  const [bancos, reabriveis] = await Promise.all([
    bancosDoEspaco(workspaceId),
    baixasReabriveis(workspaceId, visiveis.filter(p => p.liquidada_em !== null).map(p => p.id)),
  ])
  const totPagar = pagar._sum.valor_centavos ?? BigInt(0)
  const totReceber = receber._sum.valor_centavos ?? BigInt(0)
  const hojeSql = dateSql(hoje)
  const vencidas = visiveis.filter(p => !p.liquidada_em && p.vencimento < hojeSql)
  const soma = (tipo: string, lista = visiveis) => lista.filter(p => !p.liquidada_em && p.conta.tipo === tipo).reduce((s, p) => s + p.valor_centavos, BigInt(0))
  return (
    <div className="space-y-5 pb-6">
      {cabecalho}
      <PainelCockpit aria-label="Resumo das contas">
        <GradeKpi>
          <KpiCockpit rotulo="A pagar em aberto" tom="negativo" valor={<Dinheiro centavos={String(totPagar)} animar="contas:pagar" />} />
          <KpiCockpit rotulo="A receber em aberto" tom="positivo" valor={<Dinheiro centavos={String(totReceber)} animar="contas:receber" />} />
          <KpiCockpit rotulo="Diferença" destaque tom={totReceber - totPagar < BigInt(0) ? 'negativo' : 'ouro'} valor={<Dinheiro centavos={String(totReceber - totPagar)} animar="contas:dif" />} detalhe="A receber − a pagar" />
          <KpiCockpit rotulo="Vencidas" tom={vencidas.length ? 'negativo' : 'normal'} valor={<Quantidade valor={vencidas.length} animar="contas:vencidas" />}
            detalhe={vencidas.length ? <>a pagar <Dinheiro centavos={String(soma('PAGAR', vencidas))} compacto="sempre" /></> : 'Nada vencido'} />
        </GradeKpi>
      </PainelCockpit>

      <details className="group rounded-[14px] border border-[#E7E1D2] bg-white">
        <summary className={'flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-[14px] px-4 text-sm font-semibold text-[#0B1F3A] sm:px-5 ' + FOCO_CLARO}>
          Cadastrar nova conta <span aria-hidden="true" className="text-[#7A5E0C] transition-transform duration-150 group-open:rotate-45">+</span>
        </summary>
        <div className="border-t border-[#EFE9DA] p-1"><FormContaCentral hoje={hoje} chave={randomUUID()} /></div>
      </details>

      <Cartao titulo="Parcelas" descricao={parcelas.length > LIMITE ? `Mostrando ${LIMITE} parcelas, as em aberto primeiro. Os totais do painel incluem todas as contas em aberto.` : 'Em aberto primeiro, por vencimento.'}>
        {parcelas.length === 0 ? <p className="text-sm text-[#5B6472]">Nenhuma conta cadastrada ainda. Use “Cadastrar nova conta” acima.</p> : (
          <TabelaERP rotulo="Parcelas" alturaMax="36rem">
            <thead><tr><th>Vencimento</th><th>Descrição</th><th>Fornecedor ou cliente</th><th>Tipo</th><th className="n">Parcela</th><th className="n">Valor</th><th>Situação</th></tr></thead>
            <tbody>
              {visiveis.map(item => {
                const tipo = item.conta.tipo === 'PAGAR' ? 'PAGAR' : 'RECEBER'
                const atrasada = !item.liquidada_em && item.vencimento < hojeSql
                const versaoReabertura = reabriveis.get(item.id)
                return (
                  <tr key={item.id}>
                    <td className="num whitespace-nowrap">{dataBr(item.vencimento)}</td>
                    <td className="min-w-[12rem]"><span className="font-semibold text-[#0B1F3A]">{item.conta.descricao}</span>{item.conta.categoria && <span className="block text-xs text-[#5B6472]">{item.conta.categoria}</span>}</td>
                    <td className="min-w-[9rem]">{item.conta.contraparte ? <Nome>{item.conta.contraparte}</Nome> : <span className="text-[#5B6472]">—</span>}</td>
                    <td>{tipo === 'PAGAR' ? 'A pagar' : 'A receber'}</td>
                    <td className="n">{item.numero}</td>
                    <td className={'n ' + (tipo === 'PAGAR' ? 'text-[#B42318]' : 'text-[#1F7A4D]')}><Dinheiro centavos={String(tipo === 'PAGAR' ? -item.valor_centavos : item.valor_centavos)} compacto="nunca" /></td>
                    <td className="min-w-[9rem]">
                      {item.liquidada_em ? (
                        <>
                          <Selo tom="positivo">{tipo === 'PAGAR' ? 'Paga' : 'Recebida'} em {dataBr(item.liquidada_em)}</Selo>
                          {versaoReabertura !== undefined && <details>
                            <summary className={'flex min-h-9 cursor-pointer list-none items-center text-xs font-semibold text-[#0B1F3A] underline ' + FOCO_CLARO}>Reabrir baixa sem conta</summary>
                            <div className="mt-2 w-60"><ReabrirParcelaSemConta id={item.id} data={diaIso(item.liquidada_em)} versao={versaoReabertura} /></div>
                          </details>}
                        </>
                      ) : (
                        <details>
                          <summary className={'flex min-h-9 cursor-pointer list-none items-center gap-2 ' + FOCO_CLARO}>
                            <Selo tom={atrasada ? 'negativo' : 'atencao'}>{atrasada ? 'Vencida' : 'Em aberto'}</Selo>
                            <span className="text-xs font-semibold text-[#0B1F3A] underline">Dar baixa</span>
                          </summary>
                          <div className="mt-2 w-60"><BaixarParcela id={item.id} tipo={tipo} bancos={bancos} hoje={hoje} /></div>
                        </details>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot><tr>
              <td colSpan={5}>Em aberto nesta lista</td>
              <td className="n"><Dinheiro centavos={String(soma('RECEBER') - soma('PAGAR'))} compacto="nunca" /></td>
              <td className="text-xs font-normal text-[#5B6472]">a receber − a pagar</td>
            </tr></tfoot>
          </TabelaERP>
        )}
      </Cartao>
    </div>
  )
}
