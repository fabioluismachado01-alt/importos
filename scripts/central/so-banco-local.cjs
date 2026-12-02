// B-10: trava dos scripts db:push:local e db:migrate:local.
// `prisma db push` e `prisma migrate dev` podem propor DROP; só rodam contra banco LOCAL.
// Confere DATABASE_URL e DIRECT_URL em CADA fonte (ambiente, .env, .env.local e
// prisma/.env, que o Prisma CLI também lê): basta uma
// delas apontar para banco remoto para recusar, porque a precedência entre fontes varia
// entre ferramentas (Prisma, Next, dotenv) e não dá para saber qual vai valer.
const fs = require('node:fs')
const path = require('node:path')

function lerEnvArquivo(arquivo, raiz = process.cwd()) {
  const p = path.join(raiz, arquivo)
  if (!fs.existsSync(p)) return {}
  const out = {}
  for (const linha of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = linha.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m) out[m[1]] = m[2].replace(/^['"]|['"]$/g, '')
  }
  return out
}

const LOCAIS = new Set(['localhost', '127.0.0.1', '::1', '[::1]', 'host.docker.internal', 'postgres', 'db'])

function hostLocal(url) {
  try { return LOCAIS.has(new URL(url).hostname.toLowerCase()) } catch { return false }
}

// fontes: { nomeDaFonte: { DATABASE_URL?, DIRECT_URL? } }
function verificar(fontes) {
  const urls = []
  for (const [fonte, env] of Object.entries(fontes)) {
    for (const k of ['DATABASE_URL', 'DIRECT_URL']) if (env && env[k]) urls.push([`${k} (${fonte})`, env[k]])
  }
  if (urls.length === 0) return 'Nenhuma DATABASE_URL/DIRECT_URL definida.'
  const remotas = urls.filter(([, v]) => !hostLocal(v)).map(([k]) => k)
  if (remotas.length) return `Recusado: ${remotas.join(', ')} não aponta para banco local. db push/migrate dev nunca rodam em produção.`
  return null
}

// Qualquer .env* dentro de prisma/ é recusado: o Prisma CLI carrega prisma/.env por conta
// própria, e um arquivo ali com a URL de produção passaria despercebido.
function envsEmPrisma(raiz) {
  const dir = path.join(raiz, 'prisma')
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir).filter((n) => n.startsWith('.env')).map((n) => `prisma/${n}`)
}

function verificarProjeto(raiz = process.cwd(), ambiente = process.env) {
  const emPrisma = envsEmPrisma(raiz)
  if (emPrisma.length) return `Recusado: existe ${emPrisma.join(', ')}. Tire o arquivo de prisma/ (use .env ou .env.local na raiz, com banco local).`
  return verificar({
    ambiente,
    '.env': lerEnvArquivo('.env', raiz),
    '.env.local': lerEnvArquivo('.env.local', raiz),
    'prisma/.env': lerEnvArquivo(path.join('prisma', '.env'), raiz),
  })
}

module.exports = { verificar, verificarProjeto, hostLocal }

if (require.main === module) {
  const erro = verificarProjeto()
  if (erro) { console.error(`[so-banco-local] ${erro}`); process.exit(1) }
}
