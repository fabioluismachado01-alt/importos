import { NextRequest, NextResponse } from 'next/server'
import { exchangeMLCode, getMLUser } from '@/lib/ml-api'
import { prisma } from '@/lib/prisma'
import { encryptToken } from '@/lib/crypto'
import { getSession } from '@/lib/auth'
import { resolverSessionSecret } from '@/lib/session-secret'
import { validarStateML, urlDoApp } from '@/lib/ml-oauth-state'

// S-08 (R-07): o state precisa ser assinado, recente e do nonce guardado na sessão
// de quem clicou em "Conectar"; o usuário da sessão precisa ser membro do workspace.
// Nada de logar a URL (ela traz o `code` do OAuth).
export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const code  = searchParams.get('code')
  const state = searchParams.get('state')
  const error = searchParams.get('error')

  let appUrl: string
  try {
    appUrl = urlDoApp(process.env.NEXT_PUBLIC_APP_URL, req.nextUrl.origin)
  } catch {
    console.error('[ML Callback] NEXT_PUBLIC_APP_URL não definida em produção')
    return NextResponse.json({ error: 'configuração incompleta do servidor' }, { status: 500, headers: { 'Cache-Control': 'no-store' } })
  }

  if (error || !code || !state) {
    return NextResponse.redirect(`${appUrl}/marketplaces?erro=acesso_negado`)
  }

  try {
    const session = await getSession()
    const dados = validarStateML(state, resolverSessionSecret(), session.mlOauthNonce)
    if (!dados || !session.userId) {
      console.warn('[ML Callback] state inválido, expirado ou sem sessão')
      return NextResponse.redirect(`${appUrl}/marketplaces?erro=state_invalido`)
    }
    // nonce é de uso único
    session.mlOauthNonce = undefined
    await session.save()

    const membro = await prisma.workspace_membro.findFirst({
      where: { user_id: session.userId, workspace_id: dados.workspaceId },
      select: { id: true },
    })
    if (!membro) {
      console.warn('[ML Callback] usuário da sessão não é membro do workspace do state')
      return NextResponse.redirect(`${appUrl}/marketplaces?erro=state_invalido`)
    }
    const workspaceId = dados.workspaceId

    const tokens = await exchangeMLCode(code)
    const mlUser = await getMLUser(tokens.access_token)

    await prisma.ml_conexao.upsert({
      where: {
        workspace_id_ml_user_id: {
          workspace_id: workspaceId,
          ml_user_id: String(mlUser.id),
        },
      },
      create: {
        workspace_id: workspaceId,
        ml_user_id: String(mlUser.id),
        nickname: mlUser.nickname,
        access_token: encryptToken(tokens.access_token),
        refresh_token: encryptToken(tokens.refresh_token),
        expires_at: new Date(Date.now() + tokens.expires_in * 1000),
      },
      update: {
        nickname: mlUser.nickname,
        access_token: encryptToken(tokens.access_token),
        refresh_token: encryptToken(tokens.refresh_token),
        expires_at: new Date(Date.now() + tokens.expires_in * 1000),
        ativo: true,
      },
    })

    return NextResponse.redirect(`${appUrl}/marketplaces?conectado=ml&conta=${encodeURIComponent(mlUser.nickname)}`)
  } catch (e) {
    console.error('[ML OAuth Callback] falha:', e instanceof Error ? e.message : 'erro desconhecido')
    return NextResponse.redirect(`${appUrl}/marketplaces?erro=falha_conexao`)
  }
}
