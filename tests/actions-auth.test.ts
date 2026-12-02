// B-03 (estático): toda função exportada de src/actions/*.ts com 'use server' é um endpoint
// chamável por POST direto (inclusive de páginas públicas como /login). Por isso cada uma
// precisa checar a sessão dentro do próprio corpo, ou estar na lista de exceções justificada.
import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { parse, temUseServer, funcoesExportadas } from './helpers/fonte-ts'
import { join } from 'node:path'

const DIR = join(__dirname, '..', 'src', 'actions')
const CHECAGEM = /\b(getAuthContext|getAuthUser|getAuthUserOrThrow|exigirWorkspaceDaSessao)\(/

const EXCECOES: Record<string, string> = {
  'auth.ts#loginAction': 'é o próprio login: não há sessão antes dele (tem limite de tentativas)',
  'auth.ts#logoutAction': 'só destrói a sessão do próprio cookie',
  'ml-listing.ts#getMLListingTaxas': 'delega para _fetchMLListing, cuja 1ª linha é getAuthContext() (conferido no teste abaixo)',
  'auth.ts#createWorkspaceAction': 'onboarding: checa session.userId direto, porque o usuário ainda não tem workspace',
}

type Exportada = { arquivo: string; nome: string; corpo: string; params: string }

// Pela AST: o corpo vai até o fim real da função; pega export function, export default,
// export const x = async () => ... e export { x }.
function exportadas(): Exportada[] {
  const lista: Exportada[] = []
  for (const arquivo of readdirSync(DIR).filter((f) => f.endsWith('.ts'))) {
    const sf = parse(join(DIR, arquivo))
    if (!temUseServer(sf)) continue
    for (const f of funcoesExportadas(sf)) lista.push({ arquivo, ...f })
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

  it('o leitor pega export default, export const e export { } e o corpo termina na função', async () => {
    const ts = (await import('typescript')).default
    const sf = ts.createSourceFile('x.ts', `'use server'
export default async function () { return 1 }
const a = async (workspaceId: string) => { await getAuthContext() }
async function b() { return 2 }
export { a, b }
export const c = async () => 3
export async function d() { return 4 }
async function depois() { await getAuthContext() }`, ts.ScriptTarget.Latest, true)
    const fs = funcoesExportadas(sf)
    expect(fs.map((f) => f.nome)).toEqual(['default', 'a', 'b', 'c', 'd'])
    expect(fs.find((f) => f.nome === 'a')!.params).toContain('workspaceId')
    // o corpo de d não pode "herdar" o getAuthContext da função seguinte
    expect(CHECAGEM.test(fs.find((f) => f.nome === 'd')!.corpo)).toBe(false)
  })

  it('getMLListingTaxas continua delegando para função que checa a sessão', () => {
    const fonte = readFileSync(join(DIR, 'ml-listing.ts'), 'utf8')
    expect(fonte).toMatch(/async function _fetchMLListing\(url: string\): Promise<MLListingTaxas> \{\n  const \{ workspaceId \} = await getAuthContext\(\)/)
    expect(fonte).toMatch(/return \{ ok: true, data: await _fetchMLListing\(url\) \}/)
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
    const recebemWs = todas.filter((f) => /\bworkspaceId\b/.test(f.params))
    const semConferir = recebemWs.filter((f) => !/exigirWorkspaceDaSessao\(/.test(f.corpo)).map((f) => `${f.arquivo}#${f.nome}`)
    expect(semConferir).toEqual([])
  })
})
