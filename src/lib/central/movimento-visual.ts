const vistos = new Set<string>()
const prefixo = 'ci-motion-v1:'

/** Uma entrada por aba; fallback em memória se o navegador recusar armazenamento. */
export function primeiraPinturaVisual(chave: string): boolean {
  if (vistos.has(chave)) return false
  vistos.add(chave)
  try {
    const id = prefixo + chave
    if (window.sessionStorage.getItem(id)) return false
    window.sessionStorage.setItem(id, '1')
  } catch { /* A primeira visita continua funcionando com a memória da aba. */ }
  return true
}
