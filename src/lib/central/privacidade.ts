export type EstadoPrivacidade = 'carregando' | 'privado' | 'normal'

export function estadoPrivacidade(preferencia: boolean | null): EstadoPrivacidade {
  if (preferencia === null) return 'carregando'
  return preferencia ? 'privado' : 'normal'
}
