// S-08 (R-07): `state` do OAuth do Mercado Livre assinado com HMAC.
// Formato: base64url(JSON {w: workspaceId, n: nonce, t: emitidoEm}) + "." + base64url(HMAC-SHA256).
// O nonce também fica na sessão de quem clicou em "Conectar"; o callback só aceita
// o state se a assinatura bate, não expirou e o nonce é o da sessão atual.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

export const VALIDADE_STATE_MS = 10 * 60 * 1000

export type DadosStateML = { workspaceId: string; nonce: string; emitidoEm: number }

function assinar(payload: string, segredo: string): string {
  return createHmac('sha256', `ml-oauth-state:${segredo}`).update(payload).digest('base64url')
}

export function novoNonce(): string {
  return randomBytes(16).toString('base64url')
}

export function criarStateML(dados: DadosStateML, segredo: string): string {
  const payload = Buffer.from(JSON.stringify({ w: dados.workspaceId, n: dados.nonce, t: dados.emitidoEm })).toString('base64url')
  return `${payload}.${assinar(payload, segredo)}`
}

export function validarStateML(
  state: string | null | undefined,
  segredo: string,
  nonceDaSessao: string | null | undefined,
  agora: number = Date.now(),
): DadosStateML | null {
  if (!state || !nonceDaSessao || state.length > 1000) return null
  const partes = state.split('.')
  if (partes.length !== 2) return null
  const [payload, assinatura] = partes
  const esperado = Buffer.from(assinar(payload, segredo))
  const recebido = Buffer.from(assinatura)
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return null
  let dados: { w?: unknown; n?: unknown; t?: unknown }
  try { dados = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) } catch { return null }
  if (typeof dados.w !== 'string' || typeof dados.n !== 'string' || typeof dados.t !== 'number') return null
  if (dados.n !== nonceDaSessao) return null
  if (agora - dados.t > VALIDADE_STATE_MS || dados.t - agora > 60_000) return null
  return { workspaceId: dados.w, nonce: dados.n, emitidoEm: dados.t }
}

// Para onde o callback volta (Revisor 10). Em produção, só NEXT_PUBLIC_APP_URL: sem ela
// (ou com valor inválido) é erro, nunca o Host da requisição, que pode ser forjado.
// Fora de produção, sem a variável, usa a origem da requisição (dev local / túnel).
export function urlDoApp(envUrl: string | undefined, origemDaRequisicao: string, nodeEnv: string | undefined = process.env.NODE_ENV): string {
  const valida = !!envUrl && /^https?:\/\/[^/\s]+/.test(envUrl)
  if (valida) return envUrl!.replace(/\/+$/, '')
  if (nodeEnv === 'production') throw new Error('NEXT_PUBLIC_APP_URL não definida (ou inválida) em produção')
  return origemDaRequisicao.replace(/\/+$/, '')
}
