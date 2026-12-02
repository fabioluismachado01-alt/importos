import 'server-only'

const VALIDAR_NFE = 'https://platform.notaas.com.br/api/v1/nfe/emitir?dryRun=true'

/** Validação estrutural: não transmite para a SEFAZ nem emite nota. */
export async function validarEstruturaNfe(
  rascunho: Readonly<Record<string, unknown>>,
  { apiKeyTeste, fetcher = fetch }: { apiKeyTeste: string; fetcher?: typeof fetch },
) {
  if (!apiKeyTeste.trim()) throw new Error('Credencial do projeto de teste não configurada')
  const resposta = await fetcher(VALIDAR_NFE, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': apiKeyTeste },
    body: JSON.stringify({ ...rascunho, modelo: 55, dryRun: true }),
    signal: AbortSignal.timeout(15_000),
    redirect: 'error',
    cache: 'no-store',
  })
  // Uma resposta de emissão assíncrona seria um caso inesperado, nunca um sucesso.
  return { valido: resposta.status === 200, status: resposta.status }
}
