// V-15: modo privacidade global (ARQUITETURA.md 3.3). Mesmo ciclo de 4 níveis que o
// MLPedidosView já tinha no estado local `vis`:
//   0 = tudo visível · 1 = nomes ocultos · 2 = nomes e valores · 3 = tudo (inclui contagens e %)
export type NivelPrivacidade = 0 | 1 | 2 | 3

export const COOKIE_PRIVACIDADE = 'ci_privacidade'
export const STORAGE_PRIVACIDADE = 'ci_privacidade'

export const ROTULO_NIVEL: Record<NivelPrivacidade, string> = {
  0: 'Tudo visível',
  1: 'Nomes ocultos',
  2: 'Nomes e valores ocultos',
  3: 'Tudo oculto',
}

export function proximoNivel(n: NivelPrivacidade): NivelPrivacidade {
  return ((n + 1) % 4) as NivelPrivacidade
}

/** Lê o nível guardado (cookie/localStorage). Qualquer coisa estranha vira 0. */
export function lerNivel(v: string | null | undefined): NivelPrivacidade {
  const n = Number(v)
  return n === 1 || n === 2 || n === 3 ? n : 0
}

export const ocultaNome = (n: NivelPrivacidade) => n >= 1
export const ocultaValor = (n: NivelPrivacidade) => n >= 2
export const ocultaTudo = (n: NivelPrivacidade) => n >= 3

export const MASCARA_NOME = '••••••••••'
export const MASCARA_VALOR = '••••••'

/** Troca todo "R$ 1.234,56" (ou "-R$ 1,00", "R$ -1,00") de um texto pela máscara. */
export function mascararReais(texto: string, mascara = MASCARA_VALOR): string {
  return texto.replace(/(?:[-−]\s?)?R\$\s?[-−]?\s?[\d.]+(?:,\d+)?/g, 'R$ ' + mascara)
}
