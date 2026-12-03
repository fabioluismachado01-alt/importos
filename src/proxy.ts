import { type NextRequest, NextResponse } from 'next/server'
import { getIronSession } from 'iron-session'
import { SESSION_OPTIONS } from '@/lib/auth'
import type { SessionData } from '@/types/auth'
import { ehRotaPublica, respostaSemSessao } from '@/lib/rotas-publicas'

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (ehRotaPublica(pathname)) {
    return NextResponse.next()
  }

  // Estáticos ficam de fora pelo `matcher` abaixo (S-07): não há mais exceção
  // para "qualquer caminho com ponto", que deixava passar rotas sem sessão.

  // iron-session aceita a interface de cookies do Next.js middleware
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const session = await getIronSession<SessionData>(request.cookies as any, SESSION_OPTIONS)

  if (!session.userId) {
    if (respostaSemSessao(pathname) === 'json-401') {
      return NextResponse.json({ error: 'não autenticado' }, { status: 401, headers: { 'Cache-Control': 'no-store' } })
    }
    return NextResponse.redirect(new URL('/login', request.url))
  }

  return NextResponse.next()
}

export const config = {
  // Exclui do proxy só: arquivos do build, otimizador de imagem, favicon, service
  // worker, manifest, a pasta /brand e /templates e imagens/fontes fora de /api.
  matcher: [
    '/((?!_next/static/|_next/image|favicon\\.ico$|sw\\.js$|manifest\\.json$|brand/|templates/|(?!api/).*\\.(?:png|jpg|jpeg|svg|webp|ico|woff2?)$).*)',
  ],
}
