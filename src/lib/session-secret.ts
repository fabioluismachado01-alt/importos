// S-04: a senha que cifra o cookie de sessão (iron-session).
// Em produção a variável SESSION_SECRET é obrigatória: sem ela o app recusa abrir
// sessões em vez de usar um valor que está no repositório (qualquer um forjaria um cookie).
// Durante o `next build` (NEXT_PHASE=phase-production-build) não há requisições,
// então o build não depende da variável.

// Só para desenvolvimento local e testes. Nunca vale em produção.
const SEGREDO_DEV = 'importos-dev-secret-minimo-32-caracteres!!'

type Env = Record<string, string | undefined>

export function resolverSessionSecret(env: Env = process.env): string {
  const segredo = env.SESSION_SECRET
  if (segredo) {
    if (segredo.length < 32) throw new Error('SESSION_SECRET precisa ter pelo menos 32 caracteres')
    return segredo
  }
  const emBuild = env.NEXT_PHASE === 'phase-production-build'
  if (env.NODE_ENV === 'production' && !emBuild) {
    throw new Error('SESSION_SECRET não definida em produção')
  }
  return SEGREDO_DEV
}
