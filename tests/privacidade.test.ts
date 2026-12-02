// V-15/V-16: modo privacidade global com os mesmos 4 níveis do MLPedidosView.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { lerNivel, proximoNivel, ocultaNome, ocultaValor, ocultaTudo, type NivelPrivacidade } from '../src/lib/privacidade'

describe('níveis de privacidade', () => {
  it('ciclo 0 → 1 → 2 → 3 → 0 (o mesmo (v + 1) % 4 do botão antigo)', () => {
    const seq: NivelPrivacidade[] = [0]
    for (let i = 0; i < 4; i++) seq.push(proximoNivel(seq[seq.length - 1]))
    expect(seq).toEqual([0, 1, 2, 3, 0])
  })
  it('o que cada nível esconde (igual a vis >= 1, vis >= 2, vis >= 3)', () => {
    expect([0, 1, 2, 3].map((n) => ocultaNome(n as NivelPrivacidade))).toEqual([false, true, true, true])
    expect([0, 1, 2, 3].map((n) => ocultaValor(n as NivelPrivacidade))).toEqual([false, false, true, true])
    expect([0, 1, 2, 3].map((n) => ocultaTudo(n as NivelPrivacidade))).toEqual([false, false, false, true])
  })
  it('cookie inválido ou ausente vira 0', () => {
    expect(lerNivel(undefined)).toBe(0)
    expect(lerNivel('9')).toBe(0)
    expect(lerNivel('abc')).toBe(0)
    expect(lerNivel('2')).toBe(2)
  })
})

describe('MLPedidosView (V-16)', () => {
  const fonte = readFileSync(join(__dirname, '..', 'src', 'components', 'marketplaces', 'MLPedidosView.tsx'), 'utf8')
  it('lê o nível do contexto global, sem estado local', () => {
    expect(fonte).toMatch(/const \{ nivel: vis, ciclar: ciclarPrivacidade \} = usePrivacidade\(\)/)
    expect(fonte).not.toMatch(/useState<Vis>/)
    expect(fonte).toMatch(/onClick=\{ciclarPrivacidade\}/)
  })
  it('as máscaras continuam as mesmas (nome a partir de 1, valor a partir de 2)', () => {
    expect(fonte).toContain("const mascaraNome  = (s: string) => vis >= 1 ? '••••••••••' : s")
    expect(fonte).toContain("const mascaraValor = (s: string) => vis >= 2 ? '—' : s")
  })
})

describe('cartões com privacidade (V-17)', () => {
  const ler = (...p: string[]) => readFileSync(join(__dirname, '..', 'src', ...p), 'utf8')
  const arquivos: [string, string][] = [
    ['Dashboard', ler('app', '(app)', 'dashboard', 'page.tsx')],
    ['Faturamento', ler('components', 'faturamento', 'FaturamentoAnualView.tsx')],
    ['Executivo', ler('components', 'faturamento', 'PainelExecutivoView.tsx')],
  ]
  it('todo valor em R$ mostrado como texto passa por <Valor>', () => {
    for (const [nome, fonte] of arquivos) {
      // {brl(x)} ou {formatCurrency(x)} como filho de JSX, fora de um <Valor>
      const soltos = fonte.match(/(?<!<Valor>|=)\{(brl|formatCurrency)\([^{}]*\)\}/g) ?? []
      expect(soltos, nome).toEqual([])
      expect(fonte, nome).toContain('<Valor>')
    }
  })
})
