// V-18/V-19: paleta Ctrl+K.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const fonte = readFileSync(join(__dirname, '..', 'src', 'components', 'busca', 'PaletaBusca.tsx'), 'utf8')

describe('paleta Ctrl+K', () => {
  it('abre com Ctrl/Cmd+K e usa o índice de rotas.ts', () => {
    expect(fonte).toMatch(/e\.ctrlKey \|\| e\.metaKey/)
    expect(fonte).toMatch(/e\.key\.toLowerCase\(\) === 'k'/)
    expect(fonte).toContain("from '@/lib/rotas'")
  })
  it('<dialog> nativo com combobox/listbox acessível', () => {
    expect(fonte).toContain('showModal()')
    expect(fonte).toContain('role="combobox"')
    expect(fonte).toContain('role="listbox"')
    expect(fonte).toContain('aria-activedescendant')
  })
  it('sem animação de abrir/fechar (atalho de teclado)', () => {
    expect(fonte).not.toMatch(/animate-|transition-(all|opacity|transform)|@keyframes|starting:/)
  })
})
