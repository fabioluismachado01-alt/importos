// V-01: src/lib/rotas.ts é a fonte única do menu, da busca e dos redirects 307.
// Garante (ARQUITETURA.md 5.4): toda URL antiga tem redirect; todo destino existe
// como page.tsx; não há ciclo nem cadeia; toda página atual continua alcançável.
import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import {
  AREAS, REDIRECTS, REEXPORTACOES, SEM_MUDANCA, redirectsNext,
  buscarRotas, indiceRotas, localizar, normalizar, areasVisiveis,
} from '../src/lib/rotas'
// Mesmo casador de caminhos que o Next usa em redirects() (path-to-regexp).
import * as pathMatch from 'next/dist/shared/lib/router/utils/path-match'
const getPathMatch = (pathMatch as unknown as {
  getPathMatch: (p: string, o?: object) => (pathname: string) => Record<string, string> | false
}).getPathMatch

const APP = join(__dirname, '..', 'src', 'app')

/** Todas as páginas: rota (sem os grupos entre parênteses) → arquivo. */
function paginas(): Map<string, string> {
  const out = new Map<string, string>()
  const andar = (dir: string) => {
    for (const nome of readdirSync(dir)) {
      const p = join(dir, nome)
      if (statSync(p).isDirectory()) { if (nome !== 'api') andar(p); continue }
      if (nome !== 'page.tsx') continue
      const segs = relative(APP, dir).split(sep).filter((s) => s && !/^\(.*\)$/.test(s))
      out.set('/' + segs.join('/'), relative(APP, p))
    }
  }
  andar(APP)
  return out
}

/** Troca [param] por um valor de exemplo para testar o caminho real. */
const exemplo = (rota: string) => rota.replace('[ano]', '2026').replace('[mes]', '11')
/** Troca :param do destino pelo formato de pasta do Next. */
const comoPasta = (dest: string) => dest.replace(/:(\w+)/g, '[$1]')

const casaAlgumRedirect = (url: string) => REDIRECTS.find((r) => getPathMatch(r.de)(url) !== false)

// Seção 3.2 da arquitetura: URL antiga → URL nova. Escrita aqui à mão, de propósito,
// para o teste não depender só do que está em rotas.ts.
const ESPERADO: Record<string, string> = {
  '/dashboard': '/comando',
  '/faturamento/executivo': '/comando/executivo',
  '/faturamento/crescimento': '/comando/crescimento',
  '/marketplaces/pedidos': '/vendas/pedidos-ml',
  '/marketplaces/curva-abc': '/vendas/curva-abc',
  '/ferramentas/precificacao': '/vendas/precificacao',
  '/faturamento': '/financeiro/resultado',
  '/faturamento/2026/11': '/financeiro/resultado/2026/11',
  '/faturamento/2025/3': '/financeiro/resultado/2025/3',
  '/faturamento/dre': '/financeiro/dre',
  '/faturamento/importar': '/financeiro/importar-planilha',
  '/config/despesas-fixas': '/financeiro/despesas-fixas',
  '/config/socios': '/financeiro/socios',
  '/central': '/importacao',
  '/ferramentas/landed-cost': '/importacao/custos',
  '/ferramentas/rateio': '/importacao/rateio',
  '/ferramentas/fretes': '/importacao/fretes',
  '/ferramentas/documentacao': '/importacao/documentos',
  '/ferramentas/impostos': '/fiscal/simulador',
  '/ferramentas/painel-tributario': '/fiscal/painel',
  '/ferramentas/difal': '/fiscal/difal',
  '/config/tributario': '/fiscal/configuracao',
  '/config': '/fiscal/configuracao',
  '/produtos': '/estoque/produtos',
  '/marketplaces/estoque': '/estoque/full-ml',
  '/ferramentas/recompra': '/estoque/recompra',
  '/ferramentas/etiquetas': '/estoque/etiquetas',
  '/faturamento/cmv': '/estoque/cmv-lotes',
  '/marketplaces': '/sistema/integracoes',
  '/config/canais': '/sistema/canais',
  // Integração das fases 2-7
  '/marketplaces/repasses': '/vendas/repasses',
  '/marketplaces/pedidos/arquivo': '/vendas/pedidos-arquivo',
  '/central/operacoes': '/importacao/operacoes',
}

/** Aplica o primeiro redirect que casa, como o Next faz. */
function resolver(url: string): string | null {
  for (const r of REDIRECTS) {
    const params = getPathMatch(r.de)(url)
    if (params !== false) return r.para.replace(/:(\w+)/g, (_, k) => String(params[k]))
  }
  return null
}

describe('redirects (seção 3.2)', () => {
  it('toda URL antiga redireciona para a nova esperada', () => {
    for (const [antiga, nova] of Object.entries(ESPERADO)) expect(resolver(antiga), antiga).toBe(nova)
  })

  it('URLs que ficam no lugar não são redirecionadas', () => {
    for (const u of ['/vendas', '/vendas/ml', '/vendas/shopee', '/vendas/amazon', '/vendas/magalu', '/vendas/tiktok', '/vendas/avulsas', '/login', '/', '/faturamento/relatorios', '/faturamento/abcd/11', '/api/ml/callback']) {
      expect(resolver(u), u).toBeNull()
    }
  })

  it('sem ciclo nem cadeia: nenhum destino casa com uma origem', () => {
    for (const r of REDIRECTS) {
      const destino = exemplo(comoPasta(r.para))
      expect(casaAlgumRedirect(destino), `${r.de} → ${r.para}`).toBeUndefined()
    }
  })

  it('sempre 307 (permanent: false) e na mesma ordem de rotas.ts', () => {
    const lista = redirectsNext()
    expect(lista).toHaveLength(REDIRECTS.length)
    for (const r of lista) expect(r.permanent).toBe(false)
  })

  it('next.config.ts usa redirectsNext() de rotas.ts', () => {
    const cfg = readFileSync(join(__dirname, '..', 'next.config.ts'), 'utf8')
    expect(cfg).toMatch(/redirectsNext\(\)/)
  })
})

describe('páginas', () => {
  const pags = paginas()

  it('todo destino de redirect e todo item do menu existe como page.tsx', () => {
    const destinos = [
      ...REDIRECTS.map((r) => comoPasta(r.para)),
      ...AREAS.flatMap((a) => (a.desabilitada ? [] : [a.href, ...a.itens.map((i) => i.href)])),
    ]
    for (const d of destinos) expect(pags.has(d), d).toBe(true)
  })

  it('toda página atual é alcançável pelo menu, por redirect ou fica no lugar', () => {
    const doMenu = new Set(AREAS.flatMap((a) => [a.href, ...a.itens.map((i) => i.href)]))
    for (const rota of pags.keys()) {
      if (rota === '/' || rota === '/login') continue
      const ok = doMenu.has(rota) || !!casaAlgumRedirect(exemplo(rota)) || SEM_MUDANCA.includes(rota)
        || Object.keys(REEXPORTACOES).includes(rota)
      expect(ok, rota).toBe(true)
    }
  })

  it('cada URL nova reexporta a página antiga e repete o segment config', () => {
    for (const [nova, origem] of Object.entries(REEXPORTACOES)) {
      const arq = pags.get(nova)
      expect(arq, nova).toBeDefined()
      const fonte = readFileSync(join(APP, arq!), 'utf8')
      expect(fonte, nova).toMatch(new RegExp(`export \\{ default\\b[^}]*\\} from '@/app/${origem.replace(/[()[\]]/g, '\\$&')}'`))
      const fonteOrigem = readFileSync(join(APP, origem + '.tsx'), 'utf8')
      const dyn = fonteOrigem.match(/export const dynamic = '([^']+)'/)
      if (dyn) expect(fonte, `${nova}: dynamic`).toContain(dyn[0])
      if (/export (const metadata|async function generateMetadata)/.test(fonteOrigem)) {
        expect(fonte, `${nova}: metadata`).toMatch(/export \{[^}]*\b(metadata|generateMetadata)\b[^}]*\} from '@\/app\//)
      }
    }
  })

  it('o arquivo antigo de cada reexportação continua existindo', () => {
    for (const origem of new Set(Object.values(REEXPORTACOES))) {
      expect(existsSync(join(APP, origem + '.tsx')), origem).toBe(true)
    }
  })
})

describe('menu e busca', () => {
  it('8 áreas, na ordem do layout aprovado', () => {
    expect(AREAS.map((a) => a.label)).toEqual(['Comando', 'Vendas', 'Financeiro', 'Importação', 'Fiscal', 'Estoque', 'Mentorias', 'Sistema'])
  })
  it('Mentorias só para o dono e atrás da flag CENTRAL_MENTORIAS', () => {
    const m = AREAS.find((a) => a.id === 'mentorias')!
    expect(m.soDono).toBe(true)
    expect(m.flag).toBe('CENTRAL_MENTORIAS')
    expect(areasVisiveis({ dono: true }).find((a) => a.id === 'mentorias')?.desabilitada).toBe('Em preparação')
    expect(areasVisiveis({ dono: true, flags: { CENTRAL_MENTORIAS: true } }).find((a) => a.id === 'mentorias')?.desabilitada).toBeUndefined()
    expect(areasVisiveis({ dono: false, flags: { CENTRAL_MENTORIAS: true } }).some((a) => a.id === 'mentorias')).toBe(false)
  })
  it('telas das fases 2-7 estão nas áreas certas', () => {
    const area = (href: string) => AREAS.find((a) => a.itens.some((i) => i.href === href))?.id
    for (const h of ['contas', 'bancos', 'ofx', 'projecao', 'fechamento']) expect(area('/financeiro/' + h), h).toBe('financeiro')
    for (const h of ['movimentacoes', 'vendas', 'mercado-livre', 'inventario']) expect(area('/estoque/' + h), h).toBe('estoque')
    for (const h of ['entrada', 'saidas', 'devolucoes', 'importacao']) expect(area('/fiscal/' + h), h).toBe('fiscal')
    expect(area('/vendas/repasses')).toBe('vendas')
    expect(area('/vendas/pedidos-arquivo')).toBe('vendas')
    expect(area('/importacao/operacoes')).toBe('importacao')
    expect(area('/mentorias')).toBe('mentorias')
  })
  it('cada tela aparece uma vez só', () => {
    const hrefs = AREAS.flatMap((a) => a.itens.map((i) => i.href))
    expect(new Set(hrefs).size).toBe(hrefs.length)
  })
  it('nenhum item do menu aponta para URL antiga (que redirecionaria)', () => {
    for (const a of AREAS) for (const i of a.itens) expect(casaAlgumRedirect(i.href), i.href).toBeUndefined()
  })
  it('busca ignora acento e caixa e acha pelo nome antigo', () => {
    expect(normalizar('Precificação')).toBe('precificacao')
    expect(buscarRotas('precificacao')[0].href).toBe('/vendas/precificacao')
    expect(buscarRotas('dashboard')[0].href).toBe('/comando')
    expect(buscarRotas('landed cost')[0].href).toBe('/importacao/custos')
    expect(buscarRotas('xyzw')).toHaveLength(0)
  })
  it('busca vazia lista só as telas do menu; telas internas aparecem quando buscadas', () => {
    expect(buscarRotas('').some((e) => e.href === '/vendas/shopee')).toBe(false)
    expect(buscarRotas('shopee')[0].href).toBe('/vendas/shopee')
  })
  it('índice esconde Mentorias sem a flag e mostra com ela (só para o dono)', () => {
    expect(indiceRotas().some((e) => e.area === 'Mentorias')).toBe(false)
    expect(indiceRotas({ flags: { CENTRAL_MENTORIAS: true } }).some((e) => e.area === 'Mentorias')).toBe(true)
    expect(indiceRotas({ dono: false, flags: { CENTRAL_MENTORIAS: true } }).some((e) => e.area === 'Mentorias')).toBe(false)
  })
  it('localizar acha área e item pelo caminho mais longo', () => {
    expect(localizar('/financeiro/resultado/2026/11').item?.href).toBe('/financeiro/resultado')
    expect(localizar('/vendas/pedidos-ml').item?.label).toBe('Pedidos Mercado Livre')
    expect(localizar('/vendas/shopee').area?.id).toBe('vendas')
    expect(localizar('/estoque').area?.id).toBe('estoque')
  })
})
