import { describe, expect, it, vi } from 'vitest'
import { validarEstruturaNfe } from '../src/lib/central/nota-dry-run'

describe('Central · validação estrutural da NF-e', () => {
  it('fixa a validação sem emissão na URL e no payload mesmo com um rascunho conflitante', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }))
    expect(await validarEstruturaNfe({ modelo: 65, dryRun: false, items: [] }, { apiKeyTeste: 'ficticia', fetcher })).toEqual({ valido: true, status: 200 })
    const [url, args] = fetcher.mock.calls[0]
    expect(new URL(String(url)).searchParams.get('dryRun')).toBe('true')
    expect(JSON.parse(String(args?.body))).toMatchObject({ modelo: 55, dryRun: true })
    expect(args?.redirect).toBe('error')
  })
  it('não chama a API sem chave nem aceita uma resposta que indique fila', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 202 }))
    await expect(validarEstruturaNfe({}, { apiKeyTeste: '', fetcher })).rejects.toThrow('projeto de teste')
    expect(fetcher).not.toHaveBeenCalled()
    expect(await validarEstruturaNfe({}, { apiKeyTeste: 'ficticia', fetcher })).toEqual({ valido: false, status: 202 })
  })
})
