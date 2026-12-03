import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { alertaTabelaFinanceira } from '@/lib/central/contas'
import { competenciaFechamento, criarRascunhoAgilize, type LinhaFechamento } from '@/lib/central/fechamento'
import * as XLSX from 'xlsx'

export const runtime = 'nodejs'
const LIMITE = 5000
const dataIso = (data: Date) => data.toISOString().slice(0, 10)

export async function GET(request: Request) {
  const contexto = await getAuthContext().catch(() => null)
  if (!contexto) return new Response('Acesso restrito à Central.', { status: 401 })
  const competencia = competenciaFechamento(new URL(request.url).searchParams.get('mes'))
  if (!competencia) return new Response('Informe o mês no formato AAAA-MM.', { status: 400 })
  const workspace_id = contexto.workspaceId
  const filtro = { workspace_id, data: { gte: competencia.inicio, lt: competencia.fim } }
  try {
    const [contas, registros, transferencias] = await prisma.$transaction([
      prisma.fin_caixa.findMany({ where: { workspace_id, aberta_em: { lt: competencia.fim } }, select: { id: true, nome: true, tipo: true, banco: true }, orderBy: { nome: 'asc' } }),
      prisma.fin_movimento_caixa.findMany({
        where: filtro, orderBy: [{ data: 'asc' }, { id: 'asc' }], take: LIMITE + 1,
        select: { data: true, conta_id: true, centavos: true, tipo: true, descricao: true, parcela: { select: { conta: { select: { contraparte: true } } } } },
      }),
      prisma.fin_transferencia.findMany({
        where: filtro, orderBy: [{ data: 'asc' }, { id: 'asc' }], take: LIMITE + 1,
        select: { data: true, centavos: true, origem_id: true, destino_id: true, origem: { select: { nome: true } }, destino: { select: { nome: true } } },
      }),
    ], { isolationLevel: 'RepeatableRead' })
    if (registros.length + transferencias.length * 2 > LIMITE) return new Response('O volume deste mês excede o limite de exportação.', { status: 422 })
    const movimentos: LinhaFechamento[] = registros.map(m => ({
      contaId: m.conta_id, data: dataIso(m.data), centavos: m.centavos, tipo: m.tipo,
      descricao: m.descricao, contraparte: m.parcela?.conta.contraparte ?? undefined,
    }))
    for (const t of transferencias) {
      movimentos.push(
        { contaId: t.origem_id, data: dataIso(t.data), centavos: -t.centavos, tipo: 'Transferência interna', descricao: 'Transferência para ' + t.destino.nome },
        { contaId: t.destino_id, data: dataIso(t.data), centavos: t.centavos, tipo: 'Transferência interna', descricao: 'Transferência de ' + t.origem.nome },
      )
    }
    const livro = criarRascunhoAgilize(competencia.competencia, contas, movimentos)
    const bytes: ArrayBuffer = XLSX.write(livro, { bookType: 'xlsx', type: 'array', compression: true })
    return new Response(bytes, { headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="Central_Fechamento_RASCUNHO_' + competencia.competencia + '.xlsx"',
      'Cache-Control': 'private, no-store',
    } })
  } catch (e) {
    if (alertaTabelaFinanceira(e)) return new Response('Tabelas financeiras ainda não habilitadas neste ambiente.', { status: 422 })
    if (e instanceof RangeError) return new Response('Há valores fora da precisão suportada nesta exportação.', { status: 422 })
    return new Response('Não foi possível gerar o rascunho.', { status: 500 })
  }
}
