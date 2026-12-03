// V-10: toda action que invalida um caminho antigo também invalida o app inteiro
// (as URLs novas reexportam as páginas antigas e precisam do dado novo).
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const DIR = join(__dirname, '..', 'src', 'actions')

describe('revalidarCentral()', () => {
  it('cada bloco de revalidatePath nas actions é seguido de revalidarCentral()', () => {
    for (const nome of readdirSync(DIR).filter((n) => n.endsWith('.ts'))) {
      const linhas = readFileSync(join(DIR, nome), 'utf8').split('\n')
      linhas.forEach((l, i) => {
        if (!/^\s+revalidatePath\(/.test(l)) return
        let j = i + 1
        while (/^\s+revalidatePath\(/.test(linhas[j])) j++
        expect(linhas[j].trim(), `${nome}:${i + 1}`).toBe('revalidarCentral()')
      })
    }
  })
  it('o helper invalida o layout raiz', () => {
    const fonte = readFileSync(join(__dirname, '..', 'src', 'lib', 'revalidar-central.ts'), 'utf8')
    expect(fonte).toContain("revalidatePath('/', 'layout')")
  })
})
