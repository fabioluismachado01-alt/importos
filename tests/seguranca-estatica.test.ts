// Checagens estáticas de segurança da Fase 1A (leem o código-fonte, sem banco nem rede).
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const raiz = join(__dirname, '..')
const ler = (p: string) => readFileSync(join(raiz, p), 'utf8')

describe('S-01: /api/ml-proxy fechado', () => {
  it('não está entre as rotas públicas do proxy', () => {
    expect(ler('src/proxy.ts')).not.toMatch(/['"]\/api\/ml-proxy['"]/)
  })
  it('exige sessão, valida o caminho e não responde com CORS aberto', () => {
    const rota = ler('src/app/api/ml-proxy/route.ts')
    expect(rota).toMatch(/getAuthUser\(\)/)
    expect(rota).toMatch(/caminhoMLPermitido\(/)
    expect(rota).not.toMatch(/Access-Control-Allow-Origin/)
    expect(rota).not.toMatch(/export async function OPTIONS/)
  })
})

// Corpo de uma função exportada (até a próxima função exportada de topo).
function corpo(fonte: string, nome: string): string {
  const i = fonte.search(new RegExp(`export async function ${nome}\\b`))
  if (i < 0) throw new Error(`função ${nome} não encontrada`)
  const resto = fonte.slice(i + 1)
  const j = resto.search(/\nexport (async )?function /)
  return j < 0 ? resto : resto.slice(0, j)
}

describe('S-02: actions com sessão e filtro por workspace', () => {
  const produtos = ler('src/actions/produtos.ts')
  it('deleteProduto e saveProduto filtram por workspace', () => {
    for (const nome of ['deleteProduto', 'saveProduto']) {
      const c = corpo(produtos, nome)
      expect(c).toMatch(/getAuthContext\(\)/)
      expect(c).toMatch(/workspace_id: workspaceId/)
      expect(c).not.toMatch(/produto_catalogo\.update\(\{ where: \{ id/)
    }
  })
  it('atualizarCustoDesdeData confere o produto no workspace antes de gravar', () => {
    const c = corpo(produtos, 'atualizarCustoDesdeData')
    expect(c).toMatch(/findFirst\(\{ where: \{ id: produtoId, workspace_id: workspaceId \}/)
  })
  it('buscarTaxaML exige sessão e não lê/grava fora do workspace', () => {
    const c = corpo(ler('src/actions/ml-fee.ts'), 'buscarTaxaML')
    expect(c).toMatch(/getAuthContext\(\)/)
    expect(c.match(/ml_item_id: mlbId/g)?.length).toBe(c.match(/workspace_id: workspaceId, ml_item_id: mlbId/g)?.length)
  })
  it('saveSocio só altera sócio do workspace', () => {
    expect(corpo(ler('src/actions/config.ts'), 'saveSocio')).toMatch(/updateMany\(\{ where: \{ id: data\.id, workspace_id: workspaceId \}/)
  })
})

describe('S-03: funções internas do ML fora de arquivo "use server"', () => {
  it('ml-server.ts não é arquivo de server actions e exporta as funções internas', () => {
    const lib = ler('src/lib/ml-server.ts')
    expect(lib).not.toMatch(/^\s*['"]use server['"]/m)
    expect(lib).toMatch(/^import 'server-only'/m)
    expect(lib).toMatch(/export async function getTokenValido\(/)
    expect(lib).toMatch(/export async function runAutoSyncInterno\(/)
  })
  it('actions/ml.ts não exporta mais getTokenValido nem runAutoSyncInterno', () => {
    const acts = ler('src/actions/ml.ts')
    expect(acts).not.toMatch(/export async function (getTokenValido|runAutoSyncInterno|_gravarPedidosPagos|_sincronizarAdsML)\(/)
    expect(acts).not.toMatch(/export \{[^}]*(getTokenValido|runAutoSyncInterno)/)
  })
})

describe('S-05: seeds sem senha no código e trava nos scripts que escrevem no banco', () => {
  const arquivos = [
    ...readdirSync(join(raiz, 'scripts')).filter((f) => /\.(ts|js|cjs)$/.test(f)).map((f) => `scripts/${f}`),
    ...readdirSync(join(raiz, 'prisma')).filter((f) => /\.(ts|js)$/.test(f)).map((f) => `prisma/${f}`),
  ]
  const ESCRITA = /\.(create|update|delete|upsert|createMany|updateMany|deleteMany)\(|\$executeRaw|executeRawUnsafe|INSERT INTO|UPDATE "|UPDATE lancamento|DELETE FROM|TRUNCATE/

  it('todo script que escreve no banco tem a trava CONFIRMO_PRODUCAO no início', () => {
    const semTrava = arquivos.filter((f) => {
      const s = ler(f)
      if (!ESCRITA.test(s)) return false
      const cabeca = s.split('\n').slice(0, 4).join('\n')
      return !/if \(!process\.env\.CONFIRMO_PRODUCAO\)[^\n]*process\.exit\(1\)/.test(cabeca)
    })
    expect(semTrava).toEqual([])
  })
  it('nenhuma senha literal passada ao bcrypt', () => {
    const comLiteral = arquivos.filter((f) => /bcrypt\.hash\(\s*['"`]/.test(ler(f)))
    expect(comLiteral).toEqual([])
  })
})

describe('S-08: callback do OAuth ML', () => {
  const rota = ler('src/app/api/ml/callback/route.ts')
  it('valida o state assinado e não loga a URL com o code', () => {
    expect(rota).toMatch(/validarStateML\(/)
    expect(rota).not.toMatch(/console\.\w+\([^)]*req\.url/)
    expect(rota).not.toMatch(/localhost:3001/)
  })
})
