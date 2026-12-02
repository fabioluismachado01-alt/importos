import { describe, expect, it } from 'vitest'
import { lerExtratoOfx } from '../src/lib/central/ofx'

const linha = '<STMTTRN>\n<DTPOSTED>20261130215959.000[-3:BRT]\n<TRNAMT>-102.90\n<FITID>ABC-123\n<MEMO>Loja &amp; Café\n</STMTTRN>'
const extrato = (conteudo: string, moeda = 'BRL') => '<OFX><STMTRS>\n<CURDEF>' + moeda + '\n<BANKTRANLIST>' + conteudo + '</BANKTRANLIST></STMTRS></OFX>'

describe('Central · prévia OFX', () => {
  it('lê OFX SGML preservando o sinal, centavos e dia local', () => {
    expect(lerExtratoOfx(extrato(linha))).toEqual([{ fitId: 'ABC-123', data: '2026-11-30', centavos: -10290, descricao: 'Loja & Café' }])
  })
  it('lê OFX XML e aceita período sem movimentos', () => {
    expect(lerExtratoOfx(extrato('<STMTTRN><DTPOSTED>20261201</DTPOSTED><TRNAMT>1.2</TRNAMT><FITID>2</FITID><NAME>PIX</NAME></STMTTRN>'))[0]).toMatchObject({ centavos: 120, descricao: 'PIX' })
    expect(lerExtratoOfx(extrato(''))).toEqual([])
  })
  it('não aceita moeda estrangeira, FITID repetido nem bloco truncado', () => {
    expect(() => lerExtratoOfx(extrato(linha, 'USD'))).toThrow()
    expect(() => lerExtratoOfx(extrato(linha.repeat(2)))).toThrow()
    expect(() => lerExtratoOfx(extrato(linha.replace('</STMTTRN>', '')))).toThrow()
  })
})
