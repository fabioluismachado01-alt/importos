// Tela Bem-vindo (MARCA.md, seção 6): "Bem-vindo de volta" só no primeiro acesso do
// dia; depois, saudação pelo horário. Função pura para ser testada.
export function saudacao(agora: Date, ultimoDia: string | null, nome: string): { texto: string; dia: string } {
  const dia = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`
  const quem = nome ? `, ${nome}` : ''
  if (ultimoDia !== dia) return { texto: `Bem-vindo de volta${quem}`, dia }
  const h = agora.getHours()
  const periodo = h >= 5 && h < 12 ? 'Bom dia' : h >= 12 && h < 18 ? 'Boa tarde' : 'Boa noite'
  return { texto: `${periodo}${quem}`, dia }
}
