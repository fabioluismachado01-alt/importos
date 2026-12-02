'use client'

// Se a primeira tela abriu sem passar pelo carregamento (já estava pronta), marca a
// sessão como "vista" para o Bem-vindo não aparecer numa troca de tela depois.
import { useEffect } from 'react'
import { CHAVE_SESSAO } from './BemVindo'

export function MarcaBemVindo() {
  useEffect(() => {
    if (document.querySelector('.ci-bemvindo')) return // o próprio Bem-vindo marca ao sair
    try { sessionStorage.setItem(CHAVE_SESSAO, '1') } catch { /* modo privado */ }
    document.documentElement.dataset.bemvindo = 'visto'
  }, [])
  return null
}
