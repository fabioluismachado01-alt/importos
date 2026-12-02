// Rotas que não exigem sessão no proxy (src/proxy.ts). /api/cron valida CRON_SECRET na própria rota.
// Casam com o caminho exato ou com subcaminhos ("/login" não libera "/loginx").
const PUBLIC_PATHS = ['/login', '/api/auth', '/api/ml/callback', '/api/ping', '/api/cron']

export function ehRotaPublica(pathname: string): boolean {
  if (pathname === '/') return true // landing page pública
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p + '/'))
}
