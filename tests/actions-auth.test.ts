// B-03 (estático): toda função exportada de src/actions/*.ts com 'use server' é um endpoint
// chamável por POST direto (inclusive de páginas públicas como /login). Por isso cada uma
// precisa checar a sessão dentro do próprio corpo, ou estar na lista de exceções justificada.
import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const DIR = join(__dirname, '..', 'src', 'actions')
const CHECAGEM = /\b(getAuthContext|getAuthUser|getAuthUserOrThrow|exigirWorkspaceDaSessao)\(/

const EXCECOES: Record<string, string> = {
  'auth.ts#loginAction': 'é o próprio login: não há sessão antes dele (tem limite de tentativas)',
  'auth.ts#logoutAction': 'só destrói a sessão do próprio cookie',
  'auth.ts#createWorkspaceAction': 'onboarding: checa session.userId direto, porque o usuário ainda não tem workspace',
}

type Exportada = { arquivo: string; nome: string; corpo: string }

function exportadas(): Exportada[] {
  const lista: Exportada[] = []
  for (const arquivo of readdirSync(DIR).filter((f) => f.endsWith('.ts'))) {
    const fonte = readFileSync(join(DIR, arquivo), 'utf8')
    if (!/^\s*['"]use server['"]/.test(fonte)) continue
    const re = /export\s+(?:async\s+)?function\s+(\w+)|export\s+const\s+(\w+)\s*=/g
    const achados: Array<{ nome: string; i: number }> = []
    let m: RegExpExecArray | null
    while ((m = re.exec(fonte))) achados.push({ nome: m[1] ?? m[2], i: m.index })
    achados.forEach((a, k) => {
      lista.push({ arquivo, nome: a.nome, corpo: fonte.slice(a.i, k + 1 < achados.length ? achados[k + 1].i : fonte.length) })
    })
  }
  return lista
}

describe('server actions checam sessão (B-03)', () => {
  const todas = exportadas()

  it('encontra as actions', () => {
    expect(todas.length).toBeGreaterThan(100)
  })

  it('toda action exportada checa a sessão ou está nas exceções', () => {
    const semChecagem = todas
      .filter((f) => !CHECAGEM.test(f.corpo))
      .map((f) => `${f.arquivo}#${f.nome}`)
      .filter((k) => !(k in EXCECOES))
    expect(semChecagem).toEqual([])
  })

  it('createWorkspaceAction continua exigindo usuário na sessão', () => {
    const f = todas.find((x) => x.nome === 'createWorkspaceAction')!
    expect(f.corpo).toMatch(/if \(!session\.userId\) throw/)
  })

  it('a lista de exceções não tem nome velho', () => {
    const existentes = new Set(todas.map((f) => `${f.arquivo}#${f.nome}`))
    expect(Object.keys(EXCECOES).filter((k) => !existentes.has(k))).toEqual([])
  })

  it('funções internas sensíveis não são exportadas de arquivo "use server"', () => {
    const proibidas = ['getTokenValido', 'runAutoSyncInterno', '_gravarPedidosPagos', '_sincronizarAdsML', '_syncPedidosInterno']
    expect(todas.filter((f) => proibidas.includes(f.nome)).map((f) => `${f.arquivo}#${f.nome}`)).toEqual([])
  })

  it('actions que recebem workspaceId por parâmetro conferem com a sessão', () => {
    const recebemWs = todas.filter((f) => /^export\s+(?:async\s+)?function\s+\w+\s*\([^)]*\bworkspaceId\b/.test(f.corpo))
    const semConferir = recebemWs.filter((f) => !/exigirWorkspaceDaSessao\(/.test(f.corpo)).map((f) => `${f.arquivo}#${f.nome}`)
    expect(semConferir).toEqual([])
  })
})
