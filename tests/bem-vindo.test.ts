// V-14: tela Bem-vindo. Saudação (MARCA.md 6) e as regras de movimento reduzido.
import { describe, it, expect } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { saudacao } from '../src/lib/saudacao'

const raiz = join(__dirname, '..')

describe('saudacao', () => {
  it('primeiro acesso do dia: "Bem-vindo de volta"', () => {
    expect(saudacao(new Date(2026, 11, 2, 9), null, 'Fábio')).toEqual({ texto: 'Bem-vindo de volta, Fábio', dia: '2026-12-02' })
    expect(saudacao(new Date(2026, 11, 2, 9), '2026-12-01', 'Fábio').texto).toBe('Bem-vindo de volta, Fábio')
  })
  it('depois, pelo horário', () => {
    expect(saudacao(new Date(2026, 11, 2, 9), '2026-12-02', 'Fábio').texto).toBe('Bom dia, Fábio')
    expect(saudacao(new Date(2026, 11, 2, 12), '2026-12-02', 'Fábio').texto).toBe('Boa tarde, Fábio')
    expect(saudacao(new Date(2026, 11, 2, 18), '2026-12-02', 'Fábio').texto).toBe('Boa noite, Fábio')
    expect(saudacao(new Date(2026, 11, 2, 3), '2026-12-02', 'Fábio').texto).toBe('Boa noite, Fábio')
  })
  it('sem nome não deixa vírgula sobrando', () => {
    expect(saudacao(new Date(2026, 11, 2, 9), '2026-12-02', '').texto).toBe('Bom dia')
  })
})

describe('arquivos da tela Bem-vindo', () => {
  it('loading.tsx do grupo (app) usa o Bem-vindo', () => {
    const f = join(raiz, 'src', 'app', '(app)', 'loading.tsx')
    expect(existsSync(f)).toBe(true)
    expect(readFileSync(f, 'utf8')).toContain('CarregandoCentral')
  })
  it('movimento reduzido desliga rota, navio, pulso e entrada', () => {
    const css = readFileSync(join(raiz, 'src', 'app', 'globals.css'), 'utf8')
    const bloco = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'))
    for (const c of ['.ci-rota', '.ci-navio', '.ci-porto', '.ci-sobe', '.ci-varredura']) expect(bloco).toContain(c)
  })
  it('a etapa fica numa região aria-live e não há contador falso de porcentagem', () => {
    const tsx = readFileSync(join(raiz, 'src', 'components', 'layout', 'BemVindo.tsx'), 'utf8')
    expect(tsx).toMatch(/aria-live="polite"/)
    expect(tsx).not.toMatch(/setInterval|%<\/span>/)
  })
  it('manifest: splash do PWA em marinho e início em /comando', () => {
    const m = JSON.parse(readFileSync(join(raiz, 'public', 'manifest.json'), 'utf8'))
    expect(m.background_color).toBe('#0B1F3A')
    expect(m.theme_color).toBe('#0B1F3A')
    expect(m.start_url).toBe('/comando')
    expect(m.name).toBe('Central do Importador')
  })
})
