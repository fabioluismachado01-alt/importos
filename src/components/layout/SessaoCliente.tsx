'use client'

// Dados mínimos do usuário logado para componentes de cliente (tela Bem-vindo).
// Vem do (app)/layout.tsx, que já leu a sessão no servidor.
import { createContext, useContext } from 'react'

const SessaoContext = createContext<{ primeiroNome: string }>({ primeiroNome: '' })

export function SessaoClienteProvider({ nome, children }: { nome: string; children: React.ReactNode }) {
  const primeiroNome = (nome || '').trim().split(/\s+/)[0] ?? ''
  return <SessaoContext.Provider value={{ primeiroNome }}>{children}</SessaoContext.Provider>
}

export function useSessaoCliente() {
  return useContext(SessaoContext)
}
