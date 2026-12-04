'use server'

import { revalidatePath } from 'next/cache'
import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { dadosAjusteLocal, dadosMovimentoLocal, somaEntradasFisicas, type ResultadoMovimentoLocal } from '@/lib/central/est-movimento-local'

const erro = (mensagem: string): ResultadoMovimentoLocal => ({ ok: false, mensagem })

export async function salvarMovimentoLocal(_: ResultadoMovimentoLocal, form: FormData): Promise<ResultadoMovimentoLocal> {
  const { user, workspaceId: workspace_id } = await getAuthContext()
  const entrada = dadosMovimentoLocal.safeParse({
    chave: form.get('chave'),
    produto_id: form.get('produtoId'),
    origem_id: form.get('origemId') || null,
    destino_id: form.get('destinoId'),
    quantidade: form.get('quantidade'),
    referencia: form.get('referencia') ?? '',
  })
  if (!entrada.success) return erro('Confira o produto, os locais e a quantidade inteira informada.')
  const dados = entrada.data
  const { produto_id, origem_id, destino_id, quantidade, chave } = dados
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    try {
      const resultado = await prisma.$transaction(async tx => {
        const dono = await tx.workspace_membro.findFirst({ where: { workspace_id, user_id: user.id, role: 'OWNER' }, select: { id: true } })
        if (!dono) return erro('Só o dono do espaço pode registrar movimentações físicas.')
        const anterior = await tx.est_movimento_local.findUnique({ where: { workspace_id_chave: { workspace_id, chave } } })
        if (anterior) {
          const mesmo = anterior.registrado_por === user.id && anterior.produto_id === produto_id &&
            anterior.origem_id === origem_id && anterior.destino_id === destino_id &&
            anterior.quantidade === quantidade && anterior.referencia === dados.referencia && anterior.saldo_antes === null
          return mesmo ? { ok: true, mensagem: 'Este movimento já foi registrado.' } : erro('Esta confirmação já foi usada. Atualize a página antes de reenviar.')
        }
        const produto = await tx.produto_catalogo.findFirst({ where: { id: produto_id, workspace_id, ativo: true }, select: { id: true } })
        if (!produto) return erro('Produto ativo não encontrado no seu espaço.')
        const envolvidos = origem_id ? [origem_id, destino_id] : [destino_id]
        const locais = await tx.est_local.count({ where: { id: { in: envolvidos }, workspace_id, ativo: true } })
        if (locais !== envolvidos.length) return erro('Selecione locais ativos do seu espaço.')
        const filtro = { workspace_id, produto_id }
        const aberturas = await tx.est_movimento_local.count({
          where: { ...filtro, origem_id: null, saldo_antes: null, destino_id: { in: envolvidos } },
        })
        if (!origem_id && aberturas !== 0) return erro('O saldo inicial desse produto já foi informado neste local.')
        if (origem_id) {
          if (aberturas !== 2) return erro('Informe primeiro a contagem inicial nos dois locais, mesmo que seja zero.')
          const entradas = await tx.est_movimento_local.aggregate({ where: { ...filtro, destino_id: origem_id }, _sum: { quantidade: true, saldo_contado: true, saldo_antes: true } })
          const saidas = await tx.est_movimento_local.aggregate({ where: { ...filtro, origem_id }, _sum: { quantidade: true } })
          if (somaEntradasFisicas(entradas._sum) - (saidas._sum.quantidade ?? 0) < quantidade) {
            return erro('Saldo físico insuficiente no local de origem.')
          }
        }
        await tx.est_movimento_local.create({ data: { ...dados, workspace_id, registrado_por: user.id } })
        return { ok: true, mensagem: origem_id ? 'Transferência registrada. O estoque geral não mudou.' : 'Contagem inicial registrada.' }
      }, { isolationLevel: 'Serializable' })
      if (resultado.ok) revalidatePath('/estoque/locais/saldos')
      return resultado
    } catch (e) {
      const code = typeof e === 'object' && e !== null && 'code' in e ? e.code : null
      if ((code === 'P2034' || code === 'P2002') && tentativa === 0) continue
      if (code === 'P2021' || code === 'P2022') return erro('O saldo físico ainda não foi habilitado neste ambiente.')
      return erro('Não foi possível confirmar o movimento. Confira o histórico antes de tentar novamente.')
    }
  }
  return erro('Não foi possível confirmar o movimento.')
}

export async function ajustarContagemLocal(_: ResultadoMovimentoLocal, form: FormData): Promise<ResultadoMovimentoLocal> {
  const { user, workspaceId: workspace_id } = await getAuthContext()
  const entrada = dadosAjusteLocal.safeParse({
    chave: form.get('chave'),
    produto_id: form.get('produtoId'),
    destino_id: form.get('destinoId'),
    saldo_antes: form.get('saldoAnterior'),
    saldo_contado: form.get('saldoContado'),
    motivo_ajuste: form.get('motivo'),
    referencia: form.get('referencia') ?? '',
  })
  if (!entrada.success) return erro('Confira a quantidade inteira e informe a justificativa da recontagem.')
  const dados = entrada.data
  const { produto_id, destino_id, saldo_antes, saldo_contado, motivo_ajuste, referencia, chave } = dados
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    try {
      const resultado = await prisma.$transaction(async tx => {
        const dono = await tx.workspace_membro.findFirst({ where: { workspace_id, user_id: user.id, role: 'OWNER' }, select: { id: true } })
        if (!dono) return erro('Só o dono do espaço pode ajustar a contagem.')
        const anterior = await tx.est_movimento_local.findUnique({ where: { workspace_id_chave: { workspace_id, chave } } })
        if (anterior) {
          const mesmo = anterior.registrado_por === user.id && anterior.produto_id === produto_id &&
            anterior.destino_id === destino_id && anterior.saldo_antes === saldo_antes &&
            anterior.saldo_contado === saldo_contado && anterior.motivo_ajuste === motivo_ajuste && anterior.referencia === referencia
          return mesmo ? { ok: true, mensagem: 'Esta recontagem já foi registrada.' } : erro('Esta confirmação já foi usada. Atualize a página antes de reenviar.')
        }
        const produto = await tx.produto_catalogo.findFirst({ where: { id: produto_id, workspace_id, ativo: true }, select: { id: true } })
        const local = await tx.est_local.findFirst({ where: { id: destino_id, workspace_id, ativo: true }, select: { id: true } })
        if (!produto || !local) return erro('Selecione um produto e um local ativos do seu espaço.')
        const filtro = { workspace_id, produto_id }
        const abertura = await tx.est_movimento_local.findFirst({
          where: { ...filtro, destino_id, origem_id: null, saldo_antes: null }, select: { chave: true },
        })
        if (!abertura) return erro('Registre primeiro a contagem inicial neste local.')
        const entradas = await tx.est_movimento_local.aggregate({
          where: { ...filtro, destino_id }, _sum: { quantidade: true, saldo_contado: true, saldo_antes: true },
        })
        const saidas = await tx.est_movimento_local.aggregate({ where: { ...filtro, origem_id: destino_id }, _sum: { quantidade: true } })
        const saldo = somaEntradasFisicas(entradas._sum) - (saidas._sum.quantidade ?? 0)
        if (saldo !== saldo_antes) return erro('O saldo mudou. Atualize a página e confira antes de confirmar a recontagem.')
        if (saldo === saldo_contado) return { ok: true, mensagem: 'Sem diferença. Nenhum ajuste foi registrado.' }
        await tx.est_movimento_local.create({
          data: { ...dados, workspace_id, registrado_por: user.id, origem_id: null, quantidade: 0 },
        })
        return { ok: true, mensagem: 'Ajuste de inventário registrado. O estoque geral não mudou.' }
      }, { isolationLevel: 'Serializable' })
      if (resultado.ok) revalidatePath('/estoque/locais/saldos')
      return resultado
    } catch (e) {
      const code = typeof e === 'object' && e !== null && 'code' in e ? e.code : null
      if ((code === 'P2034' || code === 'P2002') && tentativa === 0) continue
      if (code === 'P2021' || code === 'P2022') return erro('O ajuste físico ainda não foi habilitado neste ambiente.')
      return erro('Não foi possível confirmar o ajuste. Consulte o histórico antes de tentar novamente.')
    }
  }
  return erro('Não foi possível confirmar o ajuste.')
}
