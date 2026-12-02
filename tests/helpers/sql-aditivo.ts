// Regras da seção 4.1 da arquitetura para os arquivos de prisma/sql (B-04).
// Só aditivo: nada de DROP, RENAME, ALTER COLUMN, TRUNCATE, DELETE ou UPDATE;
// ALTER TABLE só em tabela nova (fin_|est_|vnd_|fis_|men_|aud_); idempotente;
// RLS ligado em cada tabela criada; tudo dentro de BEGIN; ... COMMIT;.

export const PREFIXOS_NOVOS = /^(fin|est|vnd|fis|men|aud)_/

export function semComentarios(sql: string): string {
  return sql.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, ' ')
}

function nomeTabela(bruto: string): string {
  return bruto.replace(/"/g, '').replace(/^public\./i, '').toLowerCase()
}

// Problemas que valem para qualquer arquivo, inclusive os antigos.
export function problemasDestrutivos(sql: string): string[] {
  const s = semComentarios(sql)
    // cláusulas de FK não são comandos: ON DELETE RESTRICT / ON UPDATE CASCADE etc.
    .replace(/\bON\s+(DELETE|UPDATE)\s+(CASCADE|RESTRICT|SET\s+NULL|SET\s+DEFAULT|NO\s+ACTION)\b/gi, ' ')
  const erros: string[] = []
  for (const [nome, re] of [
    ['DROP', /\bDROP\b/i],
    ['RENAME', /\bRENAME\b/i],
    ['ALTER COLUMN', /\bALTER\s+COLUMN\b/i],
    ['TRUNCATE', /\bTRUNCATE\b/i],
    ['DELETE', /\bDELETE\b/i],
    ['UPDATE', /\bUPDATE\b/i],
  ] as const) {
    if (re.test(s)) erros.push(`usa ${nome}`)
  }
  return erros
}

// Regras completas, para todo arquivo novo da Central.
export function problemasSqlNovo(nomeArquivo: string, sql: string): string[] {
  const erros = problemasDestrutivos(sql)
  if (!/^\d{4}-\d{2}-\d{2}_fase\d+[a-z]?_[a-z0-9_]+\.sql$/.test(nomeArquivo)) {
    erros.push('nome fora do padrão AAAA-MM-DD_faseN_<nome>.sql')
  }
  const s = semComentarios(sql)
  const texto = s.trim()
  if (!/^BEGIN\s*;/i.test(texto) || !/COMMIT\s*;$/i.test(texto)) erros.push('não está dentro de BEGIN; ... COMMIT;')

  for (const m of s.matchAll(/\bALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?([\w."]+)/gi)) {
    const t = nomeTabela(m[1])
    if (!PREFIXOS_NOVOS.test(t)) erros.push(`ALTER TABLE em tabela existente: ${t}`)
  }
  const criadas: string[] = []
  for (const m of s.matchAll(/\bCREATE\s+TABLE\s+(IF\s+NOT\s+EXISTS\s+)?([\w."]+)/gi)) {
    const t = nomeTabela(m[2])
    criadas.push(t)
    if (!m[1]) erros.push(`CREATE TABLE sem IF NOT EXISTS: ${t}`)
    if (!PREFIXOS_NOVOS.test(t)) erros.push(`tabela nova sem prefixo de módulo: ${t}`)
  }
  for (const m of s.matchAll(/\bCREATE\s+(UNIQUE\s+)?INDEX\s+(IF\s+NOT\s+EXISTS\s+)?/gi)) {
    if (!m[2]) erros.push('CREATE INDEX sem IF NOT EXISTS')
  }
  if (/\bADD\s+CONSTRAINT\b/i.test(s) && !/IF\s+NOT\s+EXISTS\s*\(\s*SELECT\s+1\s+FROM\s+pg_constraint/i.test(s)) {
    erros.push('ADD CONSTRAINT fora de bloco IF NOT EXISTS (SELECT 1 FROM pg_constraint ...)')
  }
  for (const t of criadas) {
    const rls = new RegExp(`ALTER\\s+TABLE\\s+(?:"?public"?\\.)?"?${t}"?\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`, 'i')
    if (!rls.test(s)) erros.push(`tabela sem RLS: ${t}`)
  }
  return erros
}
