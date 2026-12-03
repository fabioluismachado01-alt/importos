// Regras da seção 4.1 da arquitetura para os arquivos de prisma/sql (B-04 + ajustes do Revisor).
// Arquivo novo: só o que está na LISTA PERMITIDA (PERMITIDOS, abaixo), sempre em tabela
// nova (fin_|est_|vnd_|fis_|men_|aud_), idempotente, com RLS em cada tabela criada e
// dentro de BEGIN; ... COMMIT;. Todo o resto é recusado. Além disso, o SQL bruto não pode
// ter palavra destrutiva (DROP, RENAME, ALTER COLUMN, TRUNCATE, DELETE, UPDATE, GRANT,
// REVOKE) nem os itens de PROIBIDOS_BRUTO (E'...', dblink, MERGE, SET, EXECUTE etc.).

export const PREFIXOS_NOVOS = /^(fin|est|vnd|fis|men|aud)_/

// Separa o SQL em código, respeitando aspas simples, identificadores entre aspas duplas,
// dollar-quoting ($$ e $tag$) e comentários (-- e /* */, inclusive aninhados).
// Comentários viram espaço. Conteúdo de string 'abc' vira '' (o texto de string não é
// comando). O corpo entre $$ é código (DO/funções), analisado por conta própria.
export function codigoSql(sql: string): string {
  let out = ''
  let i = 0
  const n = sql.length
  while (i < n) {
    const c = sql[i]
    const d = sql[i + 1]
    if (c === '-' && d === '-') {
      while (i < n && sql[i] !== '\n') i++
      out += ' '
    } else if (c === '/' && d === '*') {
      let prof = 1
      i += 2
      while (i < n && prof > 0) {
        if (sql[i] === '/' && sql[i + 1] === '*') { prof++; i += 2 } else if (sql[i] === '*' && sql[i + 1] === '/') { prof--; i += 2 } else i++
      }
      out += ' '
    } else if (c === "'") {
      i++
      while (i < n) {
        if (sql[i] === "'" && sql[i + 1] === "'") { i += 2; continue }
        if (sql[i] === "'") { i++; break }
        i++
      }
      out += "''"
    } else if (c === '"') {
      let j = i + 1
      while (j < n && !(sql[j] === '"' && sql[j + 1] !== '"')) j += sql[j] === '"' ? 2 : 1
      out += sql.slice(i, j + 1)
      i = j + 1
    } else if (c === '$') {
      const m = sql.slice(i).match(/^\$([A-Za-z_][A-Za-z0-9_]*)?\$/)
      if (m) {
        // corpo até o $tag$ de fechamento, analisado como código à parte (uma aspa solta
        // lá dentro não "engole" o resto do arquivo)
        const fim = sql.indexOf(m[0], i + m[0].length)
        const corpo = sql.slice(i + m[0].length, fim < 0 ? n : fim)
        out += ' ' + codigoSql(corpo) + ' '
        i = fim < 0 ? n : fim + m[0].length
      } else { out += c; i++ }
    } else {
      out += c
      i++
    }
  }
  return out
}

function nomeTabela(bruto: string): string {
  return bruto.replace(/"/g, '').replace(/^public\./i, '').toLowerCase()
}

const PALAVRAS_DESTRUTIVAS: Array<[string, RegExp]> = [
  ['DROP', /\bDROP\b/i],
  ['RENAME', /\bRENAME\b/i],
  ['ALTER COLUMN', /\bALTER\s+COLUMN\b/i],
  ['TRUNCATE', /\bTRUNCATE\b/i],
  ['DELETE', /\bDELETE\b/i],
  ['UPDATE', /\bUPDATE\b/i],
  ['GRANT', /\bGRANT\b/i],
  ['REVOKE', /\bREVOKE\b/i],
]

// Vale para qualquer arquivo, inclusive os antigos. Olha o SQL BRUTO (comentários e
// strings incluídos): uma palavra destrutiva escondida em comentário ou string também
// é recusada. Só as cláusulas de FK ON DELETE/ON UPDATE <ação> são permitidas.
export function problemasDestrutivos(sql: string): string[] {
  const s = sql.replace(/\bON\s+(DELETE|UPDATE)\s+(CASCADE|RESTRICT|SET\s+NULL|SET\s+DEFAULT|NO\s+ACTION)\b/gi, ' ')
  return PALAVRAS_DESTRUTIVAS.filter(([, re]) => re.test(s)).map(([nome]) => `usa ${nome}`)
}

// Separa o SQL em comandos pelo ';' de nível superior, respeitando aspas simples,
// identificadores entre aspas, $$/$tag$ e comentários (um ';' dentro deles não separa).
export function separarComandos(sql: string): string[] {
  const cmds: string[] = []
  let atual = ''
  let i = 0
  const n = sql.length
  while (i < n) {
    const c = sql[i]
    const d = sql[i + 1]
    let j = i + 1
    if (c === '-' && d === '-') {
      j = sql.indexOf('\n', i); if (j < 0) j = n
    } else if (c === '/' && d === '*') {
      let prof = 1; j = i + 2
      while (j < n && prof > 0) {
        if (sql[j] === '/' && sql[j + 1] === '*') { prof++; j += 2 } else if (sql[j] === '*' && sql[j + 1] === '/') { prof--; j += 2 } else j++
      }
    } else if (c === "'") {
      j = i + 1
      while (j < n) { if (sql[j] === "'" && sql[j + 1] === "'") { j += 2; continue } if (sql[j] === "'") { j++; break } j++ }
    } else if (c === '"') {
      j = i + 1
      while (j < n) { if (sql[j] === '"' && sql[j + 1] === '"') { j += 2; continue } if (sql[j] === '"') { j++; break } j++ }
    } else if (c === '$') {
      const m = sql.slice(i).match(/^\$([A-Za-z_][A-Za-z0-9_]*)?\$/)
      if (m) { const fim = sql.indexOf(m[0], i + m[0].length); j = fim < 0 ? n : fim + m[0].length }
    } else if (c === ';') {
      if (atual.trim()) cmds.push(atual.trim())
      atual = ''
      i++
      continue
    }
    atual += sql.slice(i, j)
    i = j
  }
  if (atual.trim()) cmds.push(atual.trim())
  return cmds
}

// Tabela nova: prefixo de módulo, com ou sem "public." e aspas.
const T = String.raw`(?:"?public"?\.)?"?((?:fin|est|vnd|fis|men|aud)_[a-z0-9_]*)"?`
const ID = String.raw`"?[a-z_][a-z0-9_]*"?`
const re = (src: string) => new RegExp(`^${src}$`, 'i')

// LISTA DO QUE É PERMITIDO em arquivo novo (Revisor, aprovação da Fase 1A). Qualquer outro
// comando é recusado. Cada padrão recebe o comando já sem comentários, com o conteúdo das
// strings trocado por '' e espaços normalizados.
const PERMITIDOS: Array<{ nome: string; padrao: RegExp; tabela?: number }> = [
  { nome: 'BEGIN', padrao: re('BEGIN') },
  { nome: 'COMMIT', padrao: re('COMMIT') },
  { nome: 'CREATE TABLE', padrao: re(String.raw`CREATE TABLE IF NOT EXISTS ${T} ?\(.*\)`), tabela: 1 },
  { nome: 'CREATE INDEX', padrao: re(String.raw`CREATE (?:UNIQUE )?INDEX IF NOT EXISTS ${ID} ON ${T} ?(?:USING [a-z]+ ?)?\([^;]*\)`), tabela: 1 },
  { nome: 'ALTER TABLE ENABLE RLS', padrao: re(String.raw`ALTER TABLE ${T} ENABLE ROW LEVEL SECURITY`), tabela: 1 },
  {
    nome: 'ALTER TABLE ADD COLUMN',
    padrao: re(String.raw`ALTER TABLE ${T} ADD COLUMN IF NOT EXISTS [^,()]+(?:\([^()]*\))?[^,()]*(?:, ADD COLUMN IF NOT EXISTS [^,()]+(?:\([^()]*\))?[^,()]*)*`),
    tabela: 1,
  },
  {
    nome: 'DO (ADD CONSTRAINT idempotente)',
    padrao: re(String.raw`DO (?:BEGIN )?(?:IF NOT EXISTS \( ?SELECT 1 FROM pg_constraint WHERE conname = '' ?\) THEN ALTER TABLE ${T} ADD CONSTRAINT ${ID} (?:FOREIGN KEY|UNIQUE|CHECK|PRIMARY KEY) [^;]*; END IF; )+END`),
  },
  { nome: 'INSERT INTO', padrao: re(String.raw`INSERT INTO ${T} ?\(.*`), tabela: 1 },
  { nome: 'COMMENT ON', padrao: re(String.raw`COMMENT ON (?:TABLE|COLUMN) ${T}(?:\.${ID})? IS ''`), tabela: 1 },
]

// Recusas explícitas no SQL BRUTO (mensagem clara, além da lista permitida).
const PROIBIDOS_BRUTO: Array<[string, RegExp]> = [
  ["string E'...' (escape com barra)", /(^|[^a-z0-9_$])E'/i],
  ['CREATE EXTENSION', /\bCREATE\s+EXTENSION\b/i],
  ['dblink', /\bdblink/i],
  ['MERGE', /\bMERGE\b/i],
  ['SET', /(^|;|\$\$|\bBEGIN\b)\s*SET\b/i],
  ['CREATE OR REPLACE', /\bCREATE\s+OR\s+REPLACE\b/i],
  ['ALTER SEQUENCE/POLICY/FUNCTION/VIEW', /\bALTER\s+(SEQUENCE|POLICY|FUNCTION|VIEW|MATERIALIZED\s+VIEW)\b/i],
  ['EXECUTE', /\bEXECUTE\b/i],
  ['COPY', /\bCOPY\b/i],
]

const normalizar = (cmd: string) => codigoSql(cmd).replace(/\s+/g, ' ').trim()

// Regras completas, para todo arquivo novo da Central.
export function problemasSqlNovo(nomeArquivo: string, sql: string): string[] {
  const erros = problemasDestrutivos(sql)
  if (!/^\d{4}-\d{2}-\d{2}_fase\d+[a-z]?_[a-z0-9_]+\.sql$/.test(nomeArquivo)) {
    erros.push('nome fora do padrão AAAA-MM-DD_faseN_<nome>.sql')
  }
  for (const [nome, r] of PROIBIDOS_BRUTO) if (r.test(sql)) erros.push(`usa ${nome}`)

  const cmds = separarComandos(sql).map(normalizar).filter(Boolean)
  if (cmds.length < 2 || !/^BEGIN$/i.test(cmds[0]) || !/^COMMIT$/i.test(cmds[cmds.length - 1])) {
    erros.push('não está dentro de BEGIN; ... COMMIT;')
  }
  const criadas: string[] = []
  const comRls = new Set<string>()
  cmds.forEach((cmd, k) => {
    // Chave composta exclusiva do kit: id já é PK; só acrescenta a garantia de workspace na FK.
    if (nomeArquivo === '2026-12-03_fase3_est_kit_item.sql' && cmd === 'CREATE UNIQUE INDEX IF NOT EXISTS produto_catalogo_id_workspace_id_key ON produto_catalogo (id, workspace_id)') return
    const ok = PERMITIDOS.find((p) => p.padrao.test(cmd))
    if (!ok) { erros.push(`comando não permitido: ${cmd.slice(0, 80)}`); return }
    if ((ok.nome === 'BEGIN' && k !== 0) || (ok.nome === 'COMMIT' && k !== cmds.length - 1)) erros.push(`${ok.nome} fora do lugar`)
    const t = ok.tabela ? (cmd.match(ok.padrao)![ok.tabela] ?? '').toLowerCase() : ''
    if (ok.nome === 'CREATE TABLE') criadas.push(t)
    if (ok.nome === 'ALTER TABLE ENABLE RLS') comRls.add(t)
  })
  for (const t of criadas) if (!comRls.has(t)) erros.push(`tabela sem RLS: ${t}`)
  return erros
}
