'use server'

import { revalidatePath } from 'next/cache'
import { revalidarCentral } from '@/lib/revalidar-central'
import { getAuthContext } from '@/lib/auth'
import { alertaTabelaFinanceira, hojeBrasilia, type ResultadoConta } from '@/lib/central/contas'
import { conferirParcelaOfx, hashContaOfx, lerArquivoOfx, lerContaOfx, lerVinculoOfx } from '@/lib/central/confirmar-ofx'
import { finalConta } from '@/lib/central/ofx'
import { calcularSaldoCaixa, emCaixaSerial, erroCaixa } from '@/lib/central/saldo-caixa-server'
import { avisoSaldo } from '@/lib/central/caixa'
import { chaveBaixa } from '@/lib/central/estorno'

export async function confirmarConciliacaoOfx(_: ResultadoConta, form: FormData): Promise<ResultadoConta> {
  const { workspaceId, user } = await getAuthContext()
  try {
    const linha = lerVinculoOfx(form, hojeBrasilia())
    const arquivo = lerArquivoOfx(form)
    const contaOfx = lerContaOfx(form)
    let aviso: string | undefined
    const repetida = await emCaixaSerial(async tx => {
      const vinculada = await tx.fin_conciliacao_ofx.findUnique({
        where: { workspace_id_conta_id_fitid_ativo: { workspace_id: workspaceId, conta_id: linha.conta_id, fitid_ativo: linha.fitid } },
      })
      if (vinculada) {
        if (vinculada.parcela_id === linha.parcela_id && vinculada.centavos === linha.centavos &&
            vinculada.data.getTime() === linha.data.getTime()) return true
        throw new RangeError('Esta linha do extrato já está conciliada nesta conta.')
      }
      const [parcela, conta] = await Promise.all([
        tx.fin_parcela.findFirst({
          where: { id: linha.parcela_id, workspace_id: workspaceId, liquidada_em: null },
          include: { conta: { select: { tipo: true, descricao: true } } },
        }),
        tx.fin_caixa.findFirst({ where: { id: linha.conta_id, workspace_id: workspaceId } }),
      ])
      if (!parcela) throw new RangeError('Parcela não encontrada ou já baixada. Nenhum lançamento foi feito.')
      if (!conta) throw new RangeError('Conta bancária não encontrada neste espaço.')
      if (linha.data < conta.aberta_em) throw new RangeError('A linha é anterior à abertura registrada nesta conta.')
      const movimento = conferirParcelaOfx(linha, { ...parcela, tipo: parcela.conta.tipo })
      const avisos: string[] = []
      if (contaOfx) {
        const hash = hashContaOfx(workspaceId, contaOfx)
        if (!conta.ofx_conta_hash) {
          // Primeira conciliação desta conta: aprende a conta do OFX (hash + 4 últimos dígitos).
          await tx.fin_caixa.updateMany({
            where: { id: conta.id, workspace_id: workspaceId, ofx_conta_hash: null },
            data: { ofx_conta_hash: hash, conta_final: finalConta(contaOfx.acctId) || null },
          })
        } else if (conta.ofx_conta_hash !== hash) {
          avisos.push('O extrato parece ser de outra conta (final ' + (finalConta(contaOfx.acctId) || '?') + ', cadastrada final ' + (conta.conta_final ?? '?') + '). Confira se escolheu a conta certa.')
        }
      }
      let arquivoId: string | null = null
      if (arquivo) {
        const chaveArquivo = { workspace_id: workspaceId, conta_id: conta.id, arquivo_sha256: arquivo.sha256 }
        arquivoId = (await tx.fin_ofx_arquivo.findUnique({ where: { workspace_id_conta_id_arquivo_sha256: chaveArquivo }, select: { id: true } }))?.id
          ?? (await tx.fin_ofx_arquivo.create({ data: { ...chaveArquivo, arquivo_nome: arquivo.nome, qtd_linhas: arquivo.linhas, registrado_por: user.id }, select: { id: true } })).id
      }
      const vinculo = { arquivo_id: arquivoId, conta_id: linha.conta_id, parcela_id: linha.parcela_id, fitid: linha.fitid, fitid_ativo: linha.fitid, data: linha.data, centavos: linha.centavos }
      const baixasAnteriores = await tx.fin_movimento_caixa.count({ where: { workspace_id: workspaceId, parcela_id: linha.parcela_id, tipo: { in: ['PAGAMENTO', 'RECEBIMENTO'] } } })
      const avisoDeSaldo = movimento.centavos < BigInt(0) ? avisoSaldo(conta.nome, await calcularSaldoCaixa(tx, conta), -movimento.centavos) : undefined
      if (avisoDeSaldo) avisos.push(avisoDeSaldo)
      aviso = avisos.join(' ') || undefined
      await tx.fin_conciliacao_ofx.create({
        data: { ...vinculo, workspace_id: workspaceId, registrado_por: user.id },
      })
      await tx.fin_movimento_caixa.create({
        data: {
          ...movimento, workspace_id: workspaceId, conta_id: linha.conta_id, parcela_id: linha.parcela_id,
          chave: chaveBaixa(linha.parcela_id, baixasAnteriores), data: linha.data,
          descricao: 'OFX · ' + parcela.conta.descricao, registrado_por: user.id,
        },
      })
      const r = await tx.fin_parcela.updateMany({
        where: { id: linha.parcela_id, workspace_id: workspaceId, liquidada_em: null },
        data: { liquidada_em: linha.data },
      })
      if (r.count !== 1) throw new RangeError('A parcela já foi baixada. Nenhum lançamento foi feito.')
      return false
    })
    revalidatePath('/financeiro/bancos')
    revalidatePath('/financeiro/contas')
    revalidarCentral()
    return { ok: true, mensagem: repetida ? 'Esta linha já estava conciliada.' : linha.aprovarDiferenca ? 'Diferença aprovada e linha conciliada. Saldo e parcela atualizados na Central.' : 'Linha conciliada. Saldo e parcela atualizados na Central.', aviso }
  } catch (e) {
    if (e instanceof RangeError) return { ok: false, mensagem: e.message }
    if (erroCaixa(e, 'P2002')) return { ok: false, mensagem: 'O vínculo ou a baixa já existe. Nenhum lançamento duplicado foi feito.' }
    if (alertaTabelaFinanceira(e)) return { ok: false, mensagem: 'Este ambiente ainda não está habilitado para gravar a conciliação.' }
    return { ok: false, mensagem: 'Não foi possível conciliar. Confira o histórico antes de repetir.' }
  }
}
