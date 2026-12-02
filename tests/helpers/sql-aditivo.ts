// Regras da seção 4.1 da arquitetura para os arquivos de prisma/sql (B-04 + ajustes do Revisor).
// Só aditivo: nada de DROP, RENAME, ALTER COLUMN, TRUNCATE, DELETE, UPDATE, GRANT, REVOKE
// nem EXECUTE (SQL dinâmico esconde comandos); ALTER TABLE, INSERT/COPY e CREATE
// TRIGGER/POLICY/RULE só em tabela nova (fin_|est_|vnd_|fis_|men_|aud_); idempotente;
// RLS em cada tabela criada; tudo dentro de BEGIN; ... COMMIT;.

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

// Regras completas, para todo arquivo novo da Central.
export function problemasSqlNovo(nomeArquivo: string, sql: string): string[] {
  const erros = problemasDestrutivos(sql)
  if (!/^\d{4}-\d{2}-\d{2}_fase\d+[a-z]?_[a-z0-9_]+\.sql$/.test(nomeArquivo)) {
    erros.push('nome fora do padrão AAAA-MM-DD_faseN_<nome>.sql')
  }
  const s = codigoSql(sql)
  const texto = s.trim()
  if (!/^BEGIN\s*;/i.test(texto) || !/COMMIT\s*;$/i.test(texto)) erros.push('não está dentro de BEGIN; ... COMMIT;')
  if (/\bEXECUTE\b/i.test(sql)) erros.push('usa EXECUTE (SQL dinâmico)')

  const tabelaNova = (t: string) => PREFIXOS_NOVOS.test(nomeTabela(t))
  for (const m of s.matchAll(/\bALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?([\w."]+)/gi)) {
    if (!tabelaNova(m[1])) erros.push(`ALTER TABLE em tabela existente: ${nomeTabela(m[1])}`)
  }
  for (const m of s.matchAll(/\b(?:INSERT\s+INTO|COPY)\s+([\w."]+)/gi)) {
    if (!tabelaNova(m[1])) erros.push(`INSERT/COPY em tabela existente: ${nomeTabela(m[1])}`)
  }
  for (const m of s.matchAll(/\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:CONSTRAINT\s+)?(TRIGGER|POLICY|RULE)\b[\s\S]*?\bON\s+(?:TABLE\s+)?([\w."]+)/gi)) {
    if (!tabelaNova(m[2])) erros.push(`CREATE ${m[1].toUpperCase()} em tabela existente: ${nomeTabela(m[2])}`)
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
