import Link from 'next/link'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { alertaTabelaFinanceira, hojeBrasilia } from '@/lib/central/contas'
import { competenciaFechamento } from '@/lib/central/fechamento'
import { contasContabeis, selecaoPlano } from '@/lib/central/plano-contas'
import { Aviso, CabecalhoTela } from '@/components/central/ui'
import { Dinheiro } from '@/components/central/Numeros'
import { Nome, Numero } from '@/components/privacidade/Privacidade'
import { ClassificarMovimento, NovaContaContabil } from '@/components/financeiro/PlanoContasForm'

export const metadata = { title: 'Fechamento para a contabilidade' }
const tamanho = 25
const caixa = 'min-w-0 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-5'
const botao = 'min-h-11 rounded-[10px] bg-[#0B1F3A] px-4 text-sm font-semibold text-white hover:bg-[#132B4D] focus-visible:outline-2 focus-visible:outline-offset-2'

export default async function FechamentoCentralPage({ searchParams }: { searchParams: Promise<{ mes?: string; pagina?: string }> }) {
  const { workspaceId: workspace_id, user } = await getAuthContext()
  const params = await searchParams
  const padrao = hojeBrasilia().slice(0, 7)
  const periodo = (typeof params.mes === 'string' && competenciaFechamento(params.mes)) || competenciaFechamento(padrao)!
  const pagina = typeof params.pagina === 'string' && /^[1-9][0-9]{0,3}$/.test(params.pagina) ? Number(params.pagina) : 1
  const filtro = { workspace_id, data: { gte: periodo.inicio, lt: periodo.fim } }

  async function carregar() {
    const [membro, plano, movimentos, total] = await prisma.$transaction([
      prisma.workspace_membro.findFirst({ where: { workspace_id, user_id: user.id, role: 'OWNER' }, select: { id: true } }),
      prisma.fin_plano_conta.findMany({ where: { workspace_id }, orderBy: { codigo: 'asc' }, select: { id: true, codigo: true, nome: true } }),
      prisma.fin_movimento_caixa.findMany({
        where: filtro, orderBy: [{ data: 'asc' }, { id: 'asc' }], skip: (pagina - 1) * tamanho, take: tamanho,
        select: { id: true, data: true, descricao: true, tipo: true, centavos: true, estorno_de_id: true,
          classificacao: selecaoPlano,
          estorno_de: { select: { classificacao: selecaoPlano } },
        },
      }),
      prisma.fin_movimento_caixa.count({ where: filtro }),
    ], { isolationLevel: 'RepeatableRead' })
    return { dono: !!membro, plano, movimentos, total }
  }
  let modelo: Awaited<ReturnType<typeof carregar>> | null = null
  try { modelo = await carregar() } catch (e) {
    if (!alertaTabelaFinanceira(e)) throw e
  }
  const paginaHref = (p: number) => '/financeiro/fechamento?mes=' + periodo.competencia + '&pagina=' + p

  return <div className="max-w-4xl space-y-5">
    <CabecalhoTela area="Financeiro" titulo="Fechamento para a contabilidade" descricao="Classifique os movimentos do mês e baixe o rascunho para conciliar com extratos e com o Tiny. Nada é enviado automaticamente." />
    <form action="/financeiro/fechamento" method="get" className={'flex flex-wrap items-end gap-3 ' + caixa}>
      <label className="text-sm font-semibold text-[#0B1F3A]">Mês de referência
        <input type="month" name="mes" defaultValue={periodo.competencia} required className="num mt-1 block min-h-11 rounded-[10px] border border-[#8A8270] bg-white px-3 text-sm" />
      </label>
      <button type="submit" className={botao}>Ver mês</button>
      <button type="submit" formAction="/api/financeiro/fechamento" className={botao}>Baixar rascunho Excel</button>
    </form>
    {!modelo && <Aviso>O plano de contas aguarda a instalação do banco neste ambiente. O botão de exportação continua disponível para ambientes com as tabelas financeiras anteriores.</Aviso>}
    {modelo && <>
      <section className={caixa + ' space-y-4'} aria-labelledby="plano-contabil">
        <h2 id="plano-contabil" className="text-lg font-bold text-[#0B1F3A]">Plano de contas contábil</h2>
        <p className="text-sm text-[#5B6472]">Cadastre somente os códigos e nomes fornecidos pela contabilidade. A Central não presume os códigos da Agilize.</p>
        {modelo.dono && <NovaContaContabil />}
        {modelo.plano.length === 0 ? <p className="text-sm text-[#5B6472]">Nenhuma conta contábil cadastrada.</p> :
          <details className="text-sm"><summary className="min-h-11 cursor-pointer font-semibold">Contas cadastradas (<Numero>{modelo.plano.length}</Numero>)</summary>
            <ul className="max-h-52 space-y-1 overflow-auto">{modelo.plano.map(c => <li key={c.id} className="break-words"><span className="num font-semibold">{c.codigo}</span> · <Nome>{c.nome}</Nome></li>)}</ul>
          </details>}
      </section>
      <section className={caixa + ' space-y-4'} aria-labelledby="movimentos-contabeis">
        <h2 id="movimentos-contabeis" className="text-lg font-bold text-[#0B1F3A]">Classificação dos movimentos</h2>
        <p className="text-sm text-[#5B6472]">Classificar não altera o saldo. Estornos invertem as contas do lançamento original. Transferências internas continuam separadas no Excel.</p>
        {modelo.dono && modelo.plano.length < 2 && <Aviso>Cadastre pelo menos duas contas contábeis para classificar.</Aviso>}
        {!modelo.dono && <Aviso>Só o dono do espaço de trabalho pode editar. Você pode consultar e exportar.</Aviso>}
        {modelo.movimentos.length === 0 && <p className="text-sm">Nenhum movimento nesta página.</p>}
        {modelo.movimentos.map(m => {
          const estorno = !!m.estorno_de_id
          const c = contasContabeis(m.classificacao, m.estorno_de?.classificacao ?? null, estorno)
          return <article key={m.id} className="min-w-0 space-y-2 border-t border-[#E7E1D2] pt-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="min-w-0 break-words text-sm font-semibold"><Nome>{m.descricao}</Nome></h3>
              <span className="num text-sm"><Dinheiro valor={Number(m.centavos) / 100} /></span>
            </div>
            <p className="text-xs text-[#5B6472]">{m.data.toISOString().slice(0, 10).split('-').reverse().join('/')} · {m.tipo} · {c ? 'Classificado (' + c.debito.codigo + ' / ' + c.credito.codigo + ')' : estorno ? 'Original ainda sem classificação' : 'Pendente'}</p>
            {modelo.dono && !estorno && modelo.plano.length >= 2 &&
              <ClassificarMovimento movimentoId={m.id} contas={modelo.plano} debitoId={modelo.plano.find(a => a.codigo === c?.debito.codigo)?.id} creditoId={modelo.plano.find(a => a.codigo === c?.credito.codigo)?.id} />}
          </article>
        })}
        {(pagina > 1 || pagina * tamanho < modelo.total) && <nav aria-label="Páginas de movimentos" className="flex items-center gap-4 text-sm">
          {pagina > 1 && <Link className="underline" href={paginaHref(pagina - 1)}>Anterior</Link>}
          <span>Página {pagina}</span>
          {pagina * tamanho < modelo.total && <Link className="underline" href={paginaHref(pagina + 1)}>Próxima</Link>}
        </nav>}
      </section>
    </>}
    <Aviso>Confira os códigos e complete documentos, faturas, estoque e tarifas antes de usar o Excel com a contabilidade.</Aviso>
  </div>
}
