import { randomUUID } from 'node:crypto'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { alertaTabelaFinanceira, hojeBrasilia } from '@/lib/central/contas'
import { bancosRotulos, saldoBanco } from '@/lib/central/caixa'
import { rotulosMovimentos } from '@/lib/central/movimentos-caixa'
import { FormNovoCaixa, FormRendimentoCaixa, FormTransferenciaCaixa } from '@/components/financeiro/FormCaixaCentral'
import { BotaoEstorno } from '@/components/central/BotaoEstorno'
import { Nome } from '@/components/privacidade/Privacidade'
import { Dinheiro } from '@/components/central/Numeros'
import { Aviso, BotaoLink, CabecalhoTela, Cartao, GradeKpi, KpiCockpit, PainelCockpit, Selo, TabelaERP } from '@/components/central/ui'

export const metadata = { title: 'Bancos e investimentos' }

function dataBr(data: Date) {
  return data.toISOString().slice(0, 10).split('-').reverse().join('/')
}

async function carregar(workspace_id: string) {
  return prisma.$transaction([
    prisma.fin_caixa.findMany({ where: { workspace_id }, orderBy: { nome: 'asc' } }),
    prisma.fin_transferencia.groupBy({ by: ['origem_id'], orderBy: { origem_id: 'asc' }, where: { workspace_id }, _sum: { centavos: true } }),
    prisma.fin_transferencia.groupBy({ by: ['destino_id'], orderBy: { destino_id: 'asc' }, where: { workspace_id }, _sum: { centavos: true } }),
    prisma.fin_movimento_caixa.groupBy({ by: ['conta_id'], orderBy: { conta_id: 'asc' }, where: { workspace_id }, _sum: { centavos: true } }),
    prisma.fin_movimento_caixa.findMany({
      where: { workspace_id }, orderBy: [{ data: 'desc' }, { created_at: 'desc' }], take: 80,
      include: { conta: { select: { nome: true } }, estorno: { select: { id: true } } },
    }),
    prisma.fin_transferencia.findMany({
      where: { workspace_id }, orderBy: [{ data: 'desc' }, { created_at: 'desc' }], take: 80,
      include: { origem: { select: { nome: true } }, destino: { select: { nome: true } }, estorno: { select: { id: true } } },
    }),
  ], { isolationLevel: 'RepeatableRead' })
}

export default async function Page() {
  const { workspaceId } = await getAuthContext()
  const cabecalho = <CabecalhoTela area="Financeiro" titulo="Bancos e investimentos"
    descricao="Saldos registrados na Central: abertura, transferências internas, rendimentos e baixas vinculadas. Não são saldos consultados nos bancos."
    acoes={<><BotaoLink href="/financeiro/ofx">Conciliar OFX</BotaoLink><BotaoLink href="/financeiro/projecao">Caixa de 30 dias</BotaoLink></>} />
  let dados: Awaited<ReturnType<typeof carregar>>
  try { dados = await carregar(workspaceId) } catch (e) {
    if (!alertaTabelaFinanceira(e)) throw e
    return <div className="space-y-4">{cabecalho}<Aviso>Este ambiente ainda não está habilitado para gravar contas bancárias.</Aviso></div>
  }
  const [contas, saidas, entradas, consolidados, registros, movimentos] = dados
  const porConta = new Map(consolidados.map(m => [m.conta_id, m._sum?.centavos]))
  const porOrigem = new Map(saidas.map(s => [s.origem_id, s._sum?.centavos]))
  const porDestino = new Map(entradas.map(e => [e.destino_id, e._sum?.centavos]))
  const saldos = contas.map(c => ({
    ...c, saldo: saldoBanco(c.inicial_centavos, porDestino.get(c.id) ?? null, porOrigem.get(c.id) ?? null) + (porConta.get(c.id) ?? BigInt(0)),
  }))
  const total = saldos.reduce((s, c) => s + c.saldo, BigInt(0))
  const correntes = saldos.filter(c => c.tipo !== 'INVESTIMENTO').reduce((s, c) => s + c.saldo, BigInt(0))
  const investido = total - correntes
  const hoje = hojeBrasilia()
  return <div className="space-y-5 pb-6">
    {cabecalho}
    <PainelCockpit aria-label="Saldos">
      <GradeKpi colunas={3}>
        <KpiCockpit rotulo="Saldo total registrado" destaque tom="ouro" valor={<Dinheiro centavos={String(total)} animar="bancos:total" />} detalhe={contas.length + (contas.length === 1 ? ' conta' : ' contas')} />
        <KpiCockpit rotulo="Contas correntes" valor={<Dinheiro centavos={String(correntes)} animar="bancos:correntes" />} />
        <KpiCockpit rotulo="Investimentos" valor={<Dinheiro centavos={String(investido)} animar="bancos:invest" />} />
      </GradeKpi>
    </PainelCockpit>

    <Cartao titulo="Saldo por conta">
      {!contas.length ? <p className="text-sm text-[#5B6472]">Nenhuma conta bancária cadastrada. Cadastre a primeira em “Nova conta” abaixo.</p> : (
        <TabelaERP rotulo="Saldo por conta">
          <thead><tr><th>Conta</th><th>Banco</th><th>Tipo</th><th>Abertura</th><th className="n">Saldo de abertura</th><th className="n">Saldo atual</th></tr></thead>
          <tbody>
            {saldos.map(c => <tr key={c.id}>
              <td className="font-semibold text-[#0B1F3A]">{c.nome}</td>
              <td>{bancosRotulos[c.banco as keyof typeof bancosRotulos] ?? c.banco}</td>
              <td>{c.tipo === 'INVESTIMENTO' ? 'Investimento' : 'Conta corrente'}</td>
              <td className="num">{dataBr(c.aberta_em)}</td>
              <td className="n"><Dinheiro centavos={String(c.inicial_centavos)} compacto="nunca" /></td>
              <td className={'n ' + (c.saldo < BigInt(0) ? 'text-[#B42318]' : '')}><Dinheiro centavos={String(c.saldo)} compacto="nunca" /></td>
            </tr>)}
          </tbody>
          <tfoot><tr><td colSpan={5}>Total</td><td className="n"><Dinheiro centavos={String(total)} compacto="nunca" /></td></tr></tfoot>
        </TabelaERP>
      )}
    </Cartao>

    <div className="grid gap-4 xl:grid-cols-2"><FormNovoCaixa hoje={hoje} /><FormTransferenciaCaixa contas={contas.map(c => ({ id: c.id, nome: c.nome }))} chave={randomUUID()} hoje={hoje} /></div>
    <FormRendimentoCaixa contas={contas.filter(c => c.tipo === 'INVESTIMENTO').map(c => ({ id: c.id, nome: c.nome }))} chave={randomUUID()} hoje={hoje} />

    <Cartao titulo="Rendimentos e baixas vinculadas" descricao="Até 80 lançamentos mais recentes.">
      {!registros.length ? <p className="text-sm text-[#5B6472]">Nenhum movimento registrado.</p> : (
        <TabelaERP rotulo="Rendimentos e baixas vinculadas" alturaMax="28rem">
          <thead><tr><th>Data</th><th>Tipo</th><th>Conta</th><th>Descrição</th><th className="n">Valor</th><th>Estorno</th></tr></thead>
          <tbody>
            {registros.map(m => <tr key={m.id}>
              <td className="num">{dataBr(m.data)}</td>
              <td>{rotulosMovimentos[m.tipo] ?? m.tipo}</td>
              <td>{m.conta.nome}</td>
              <td className="min-w-[10rem]"><Nome>{m.descricao}</Nome></td>
              <td className={'n ' + (m.centavos < BigInt(0) ? 'text-[#B42318]' : 'text-[#1F7A4D]')}><Dinheiro centavos={String(m.centavos)} compacto="nunca" /></td>
              <td>{m.estorno ? <Selo>Estornado</Selo> : m.tipo !== 'ESTORNO' && <BotaoEstorno tipo="caixa" id={m.id} hoje={hoje} minimo={m.data.toISOString().slice(0, 10)} />}</td>
            </tr>)}
          </tbody>
        </TabelaERP>
      )}
    </Cartao>

    <Cartao titulo="Transferências entre contas" descricao="Até 80 transferências mais recentes.">
      {!movimentos.length ? <p className="text-sm text-[#5B6472]">Ainda não há transferências registradas.</p> : (
        <TabelaERP rotulo="Transferências entre contas" alturaMax="28rem">
          <thead><tr><th>Data</th><th>De</th><th>Para</th><th>Descrição</th><th className="n">Valor</th><th>Estorno</th></tr></thead>
          <tbody>
            {movimentos.map(m => <tr key={m.id}>
              <td className="num">{dataBr(m.data)}</td>
              <td>{m.origem.nome}</td>
              <td>{m.destino.nome}</td>
              <td className="min-w-[8rem]">{m.descricao || <span className="text-[#5B6472]">—</span>}</td>
              <td className="n"><Dinheiro centavos={String(m.centavos)} compacto="nunca" /></td>
              <td>{m.estorno ? <Selo>Estornada</Selo> : !m.estorno_de_id && <BotaoEstorno tipo="transferencia" id={m.id} hoje={hoje} minimo={m.data.toISOString().slice(0, 10)} />}</td>
            </tr>)}
          </tbody>
        </TabelaERP>
      )}
    </Cartao>
  </div>
}
