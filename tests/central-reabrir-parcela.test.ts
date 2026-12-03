import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => {
  const tx = {
    fin_parcela: { findFirst: vi.fn(), updateMany: vi.fn() },
    fin_parcela_reabertura: { create: vi.fn() },
  }
  return { tx, serial: vi.fn(), auth: vi.fn(), revalidar: vi.fn() }
})
vi.mock('@/lib/auth', () => ({ getAuthContext: h.auth }))
vi.mock('@/lib/prisma', () => ({ prisma: {} }))
vi.mock('@/lib/central/saldo-caixa-server', () => ({ emCaixaSerial: h.serial }))
vi.mock('next/cache', () => ({ revalidatePath: h.revalidar }))

import { reabrirParcelaSemContaCentral } from '@/actions/central-contas'

const vazio = { ok: false, mensagem: '' }
const dia = '2026-11-30'
const baixa = new Date(dia + 'T00:00:00Z')
function form(ajuste: Record<string, string> = {}) {
  const fd = new FormData()
  for (const [k, v] of Object.entries({
    parcela: 'p1', liquidada_em: dia, versao: '0', motivo: 'Baixa marcada por engano',
    workspace_id: 'não-confiar', ...ajuste,
  })) fd.set(k, v)
  return fd
}
beforeEach(() => {
  vi.resetAllMocks()
  h.auth.mockResolvedValue({ workspaceId: 'ws-da-sessao', user: { id: 'pessoa-da-sessao' } })
  h.serial.mockImplementation(async (operacao: (tx: typeof h.tx) => Promise<unknown>) => operacao(h.tx))
  h.tx.fin_parcela.findFirst.mockResolvedValue({ liquidada_em: baixa, _count: { reaberturas: 0 } })
  h.tx.fin_parcela.updateMany.mockResolvedValue({ count: 1 })
  h.tx.fin_parcela_reabertura.create.mockResolvedValue({ id: 'r1' })
})

describe('Reabertura da baixa sem conta bancária', () => {
  it('faz a baixa voltar a aberto e preserva a trilha na mesma transação', async () => {
    expect(await reabrirParcelaSemContaCentral(vazio, form())).toMatchObject({ ok: true })
    expect(h.serial).toHaveBeenCalledTimes(1)
    expect(h.tx.fin_parcela.findFirst).toHaveBeenCalledWith({
      where: { id: 'p1', workspace_id: 'ws-da-sessao' },
      select: { liquidada_em: true, _count: { select: { reaberturas: true } } },
    })
    expect(h.tx.fin_parcela.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'p1', workspace_id: 'ws-da-sessao', liquidada_em: baixa,
        movimentos: { none: { estorno_de_id: null, estorno: { is: null } } },
        conciliacoes: { none: { fitid_ativo: { not: null } } },
      },
      data: { liquidada_em: null },
    })
    expect(h.tx.fin_parcela_reabertura.create).toHaveBeenCalledWith({
      data: {
        parcela_id: 'p1', workspace_id: 'ws-da-sessao', versao: 1,
        liquidada_em_antes: baixa, motivo: 'Baixa marcada por engano', registrado_por: 'pessoa-da-sessao',
      },
    })
    expect(h.revalidar).not.toHaveBeenCalledWith('/financeiro/bancos')
  })

  it('não grava quando a parcela não pertence ao espaço ou já está em aberto', async () => {
    for (const parcela of [null, { liquidada_em: null, _count: { reaberturas: 0 } }]) {
      h.tx.fin_parcela.findFirst.mockResolvedValueOnce(parcela)
      expect(await reabrirParcelaSemContaCentral(vazio, form())).toMatchObject({ ok: false })
    }
    expect(h.tx.fin_parcela.updateMany).not.toHaveBeenCalled()
    expect(h.tx.fin_parcela_reabertura.create).not.toHaveBeenCalled()
  })

  it('rejeita o formulário antigo mesmo que a nova baixa seja no mesmo dia', async () => {
    h.tx.fin_parcela.findFirst.mockResolvedValue({ liquidada_em: baixa, _count: { reaberturas: 1 } })
    expect(await reabrirParcelaSemContaCentral(vazio, form())).toMatchObject({ ok: false })
    expect(h.tx.fin_parcela.updateMany).not.toHaveBeenCalled()
  })

  it('não grava trilha nem atualiza cache se as condições atômicas da baixa não batem', async () => {
    h.tx.fin_parcela.updateMany.mockResolvedValue({ count: 0 })
    expect(await reabrirParcelaSemContaCentral(vazio, form())).toMatchObject({ ok: false, mensagem: expect.stringMatching(/bancário ou conciliação/) })
    expect(h.tx.fin_parcela_reabertura.create).not.toHaveBeenCalled()
    expect(h.revalidar).not.toHaveBeenCalled()
  })

  it('não apresenta sucesso se a trilha falhar e rejeita motivo inválido antes da transação', async () => {
    expect(await reabrirParcelaSemContaCentral(vazio, form({ motivo: 'aa' }))).toMatchObject({ ok: false })
    expect(h.serial).not.toHaveBeenCalled()
    h.tx.fin_parcela_reabertura.create.mockRejectedValue({ code: 'P2021' })
    expect(await reabrirParcelaSemContaCentral(vazio, form())).toMatchObject({ ok: false, mensagem: expect.stringMatching(/não está habilitada/) })
    expect(h.revalidar).not.toHaveBeenCalled()
  })
})
