import { createHash } from 'node:crypto'
import Link from 'next/link'
import { getAuthContext } from '@/lib/auth'
import { hojeBrasilia } from '@/lib/central/contas'
import { PainelImportacoesView } from '@/components/ferramentas/PainelImportacoesView'

export const metadata = { title: 'Painel de importações | Central do Importador' }

export default async function PainelImportacoes() {
  const { workspaceId, user } = await getAuthContext()
  const chave = 'central-importacao-v1:'+createHash('sha256').update(JSON.stringify([workspaceId,user.id])).digest('hex')
  return <div className="space-y-4 pb-8">
    <header className="rounded-2xl border-t-2 border-ouro bg-gradient-to-br from-marinho to-marinho-2 p-5 text-white sm:p-7">
      <p className="text-xs font-bold uppercase tracking-widest text-ouro">Importação · Acompanhamento</p>
      <h1 className="mt-1 text-2xl font-black sm:text-3xl">Painel de importações</h1>
      <p className="mt-2 text-sm text-slate-200">Separe suas operações e acompanhe etapas e prazos de cada carga.</p>
    </header>
    <PainelImportacoesView key={chave} chave={chave} hoje={hojeBrasilia()} />
    <Link className="inline-block rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-marinho" href="/importacao">Abrir checklist original e ferramentas</Link>
  </div>
}
