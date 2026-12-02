import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { refreshMLToken } from '@/lib/ml-api'
import { encryptToken, decryptToken } from '@/lib/crypto'
import { caminhoMLPermitido } from '@/lib/ml-proxy-path'

const ML_BASE = 'https://api.mercadolibre.com'

async function getToken(): Promise<string | null> {
  const conn = await prisma.ml_conexao.findFirst({
    where: { ativo: true, NOT: { access_token: { startsWith: 'demo' } } },
    orderBy: { expires_at: 'desc' },
  })
  if (!conn) return null

  // Renova se expira em menos de 5 min
  if (conn.expires_at && conn.expires_at < new Date(Date.now() + 5 * 60_000)) {
    try {
      const t = await refreshMLToken(decryptToken(conn.refresh_token))
      await prisma.ml_conexao.update({
        where: { id: conn.id },
        data: {
          access_token: encryptToken(t.access_token),
          refresh_token: encryptToken(t.refresh_token),
          expires_at: new Date(Date.now() + t.expires_in * 1000),
        },
      })
      return t.access_token
    } catch { return decryptToken(conn.access_token) }
  }

  return decryptToken(conn.access_token)
}

export async function GET(req: NextRequest) {
  // Segurança: só caminhos públicos de catálogo/preço, já normalizados (sem /users, /orders nem '..').
  const path = caminhoMLPermitido(req.nextUrl.searchParams.get('path'))
  if (!path) {
    return NextResponse.json({ error: 'invalid path' }, { status: 400 })
  }

  const token = await getToken()
  if (!token) {
    return NextResponse.json({ error: 'ML não conectado no ImportOS' }, { status: 503 })
  }

  try {
    const res = await fetch(`${ML_BASE}${path}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      cache: 'no-store',
    })
    const data = await res.json()
    return NextResponse.json(data, {
      status: res.status,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-store',
        'X-ML-Status': String(res.status),
      },
    })
  } catch {
    return NextResponse.json({ error: 'erro ao consultar o Mercado Livre' }, { status: 502, headers: { 'Access-Control-Allow-Origin': '*' } })
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET' },
  })
}
