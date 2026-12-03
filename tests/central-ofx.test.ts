import { describe, expect, it } from 'vitest'
import { finalConta, lerExtratoOfx, lerExtratoOfxCompleto, moedaEmCentavos } from '../src/lib/central/ofx'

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
  it('não aceita moeda estrangeira, FITID ausente nem bloco truncado', () => {
    expect(() => lerExtratoOfx(extrato(linha, 'USD'))).toThrow()
    expect(() => lerExtratoOfx(extrato(linha.replace('<FITID>ABC-123', '<FITID>')))).toThrow()
    expect(() => lerExtratoOfx(extrato(linha.replace('</STMTTRN>', '')))).toThrow()
  })
  it('FITID repetido: ignora só a duplicata e avisa', () => {
    const outra = linha.replace('ABC-123', 'XYZ').replace('-102.90', '50,00')
    const r = lerExtratoOfxCompleto(extrato(linha + outra + linha))
    expect(r.linhas.map(l => [l.fitId, l.centavos])).toEqual([['ABC-123', -10290], ['XYZ', 5000]])
    expect(r.avisos).toEqual([expect.stringMatching(/ABC-123 repetido.*duplicata ignorada/)])
    const diferente = lerExtratoOfxCompleto(extrato(linha + linha.replace('-102.90', '-99.00')))
    expect(diferente.linhas).toHaveLength(1)
    expect(diferente.avisos[0]).toMatch(/data\/valor diferente/)
  })
  it('valores com vírgula decimal e separador de milhar', () => {
    const casos: Array<[string, number]> = [
      ['-102.90', -10290], ['-102,90', -10290], ['1234,5', 123450], ['1.234,56', 123456], ['1,234.56', 123456],
      ['-1.234.567,89', -123456789], ['1.234', 123400], ['1,234,567.00', 123456700], ['+7', 700], ['.5', 50], ['0,00', 0],
    ]
    for (const [txt, cent] of casos) expect(moedaEmCentavos(txt), txt).toBe(cent)
    for (const ruim of ['1,2,3', '12,34,56', '1234.567', '1.23.4', 'abc', '', '-', '1..2', '1,234,56.7']) {
      expect(() => moedaEmCentavos(ruim), ruim).toThrow()
    }
  })
  it('lê BANKID/ACCTID para conferir com a conta escolhida', () => {
    const txt = '<OFX><STMTRS><CURDEF>BRL<BANKACCTFROM><BANKID>0077<ACCTID>12345-6</BANKACCTFROM><BANKTRANLIST>' + linha + '</BANKTRANLIST></STMTRS></OFX>'
    expect(lerExtratoOfxCompleto(txt)).toMatchObject({ bankId: '0077', acctId: '12345-6' })
    expect(finalConta('12345-6')).toBe('3456')
  })
})
