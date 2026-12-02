// Rotas que não exigem sessão no proxy (src/proxy.ts). /api/cron valida CRON_SECRET na própria rota.
// Casam com o caminho exato ou com subcaminhos ("/login" não libera "/loginx").
const PUBLIC_PATHS = ['/login', '/api/auth', '/api/ml/callback', '/api/ping', '/api/cron']

export function ehRotaPublica(pathname: string): boolean {
  if (pathname === '/') return true // landing page pública
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'))
}

// Sem sessão: /api/* recebe 401 em JSON (quem chama é fetch, não navegador);
// páginas são redirecionadas para /login.
export function respostaSemSessao(pathname: string): 'json-401' | 'redirect-login' {
  return pathname === '/api' || pathname.startsWith('/api/') ? 'json-401' : 'redirect-login'
}
