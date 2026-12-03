import { createHash } from 'node:crypto'
import { z } from 'zod'
import { dateSql } from './contas'
import { movimentoDeBaixa } from './movimentos-caixa'
import { lerTolerancia } from './conciliar-ofx'

const entrada = z.object({
  conta_id: z.string().min(1).max(64),
  parcela_id: z.string().min(1).max(64),
  fitid: z.string().trim().min(1).max(255),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  centavos: z.string().regex(/^-?[1-9]\d{0,11}$/),
})

export function lerVinculoOfx(form: FormData, hoje: string) {
  const r = entrada.safeParse(Object.fromEntries(form))
  if (!r.success) throw new RangeError('Confira a conta e a linha do extrato. O identificador e o valor precisam ser válidos.')
  const data = dateSql(r.data.data)
  if (!Number.isFinite(data.getTime()) || data.toISOString().slice(0, 10) !== r.data.data || r.data.data > hoje) {
    throw new RangeError('Informe uma data de extrato válida, até hoje.')
  }
  return {
    ...r.data, data, centavos: BigInt(r.data.centavos),
    toleranciaDias: lerTolerancia(form.get('tolerancia')),
    aprovarDiferenca: form.get('aprovar_diferenca') === '1',
  }
}

const DIA = 86_400_000
const ZERO = BigInt(0)

/**
 * Revalida a linha do extrato contra a parcela no servidor:
 * - direção (sinal) igual à da parcela, sempre;
 * - data dentro da tolerância de dias (padrão ±5);
 * - valor diferente só com aprovação explícita, registrado como juros/multa (a mais) ou desconto (a menos).
 * O movimento grava o valor que de fato passou no banco.
 */
export function conferirParcelaOfx(
  linha: { data: Date; centavos: bigint; toleranciaDias?: number; aprovarDiferenca?: boolean },
  parcela: { vencimento: Date; valor_centavos: bigint; tipo: string },
) {
  const m = movimentoDeBaixa(parcela.tipo, parcela.valor_centavos)
  if ((linha.centavos < ZERO) !== (m.centavos < ZERO)) throw new RangeError('A direção do extrato (entrada/saída) não corresponde à parcela.')
  const tolerancia = linha.toleranciaDias ?? 5
  const dias = Math.round(Math.abs(linha.data.getTime() - parcela.vencimento.getTime()) / DIA)
  if (dias > tolerancia) throw new RangeError('A data do extrato está a ' + dias + ' dias do vencimento (tolerância de ' + tolerancia + ').')
  const abs = (v: bigint) => (v < ZERO ? -v : v)
  const dif = abs(linha.centavos) - abs(m.centavos)
  if (dif !== ZERO && !linha.aprovarDiferenca) {
    throw new RangeError('VALOR DIFERENTE: aprove a diferença como ' + (dif > ZERO ? 'juros/multa' : 'desconto') + ' para dar baixa.')
  }
  if (abs(linha.centavos) === ZERO) throw new RangeError('Linha sem valor.')
  return {
    tipo: m.tipo, centavos: linha.centavos,
    juros_centavos: dif > ZERO ? dif : ZERO, desconto_centavos: dif < ZERO ? -dif : ZERO,
  }
}

/** Arquivo de origem da linha (dedupe por sha256). Campos opcionais: ausentes = null. */
export function lerArquivoOfx(form: FormData) {
  const sha = form.get('arquivo_sha256')
  if (sha === null || sha === '') return null
  const nome = form.get('arquivo_nome'), linhas = form.get('arquivo_linhas')
  if (typeof sha !== 'string' || !/^[a-f0-9]{64}$/.test(sha) || typeof nome !== 'string' || !nome.trim() ||
      typeof linhas !== 'string' || !/^\d{1,6}$/.test(linhas)) {
    throw new RangeError('Identificação do arquivo OFX inválida. Selecione o arquivo de novo.')
  }
  return { sha256: sha, nome: nome.trim().slice(0, 255), linhas: Number(linhas) }
}

/** Conta informada no OFX (BANKID/ACCTID). Só passa pelo servidor para o hash; o número não é gravado. */
export function lerContaOfx(form: FormData) {
  const banco = form.get('ofx_bankid'), conta = form.get('ofx_acctid')
  if (typeof conta !== 'string' || !conta.trim()) return null
  const acct = conta.trim(), bank = typeof banco === 'string' ? banco.trim() : ''
  if (acct.length > 40 || bank.length > 20 || !/^[0-9A-Za-z.\- /]+$/.test(acct) || !/^[0-9A-Za-z.\- ]*$/.test(bank)) {
    throw new RangeError('Identificação da conta no OFX inválida.')
  }
  return { bankId: bank.replace(/^0+/, ''), acctId: acct.replace(/[^0-9A-Za-z]/g, '').toUpperCase() }
}

export function hashContaOfx(workspaceId: string, conta: { bankId: string; acctId: string }) {
  return createHash('sha256').update('ofx:' + workspaceId + ':' + conta.bankId + ':' + conta.acctId).digest('hex')
}
