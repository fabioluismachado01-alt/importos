import Link from 'next/link'
import { ArrowRight, FileText, Ship, Wallet } from 'lucide-react'

const atalhos = [
  { href:'/importacao/operacoes', titulo:'Importações', descricao:'Veja etapas e próximos marcos por operação.', Icon:Ship },
  { href:'/fiscal/entrada', titulo:'Conferência fiscal', descricao:'Confira o XML e simule a entrada sem lançar.', Icon:FileText },
  { href:'/financeiro/fechamento', titulo:'Fechamento financeiro', descricao:'Baixe um rascunho mensal para conferência.', Icon:Wallet },
] as const

export function RadarEtapas() {
  return <section aria-labelledby="radar-etapas-titulo" className="rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-5">
    <h2 id="radar-etapas-titulo" className="font-bold text-marinho">Atalhos operacionais</h2>
    <ul className="mt-3 grid gap-2 md:grid-cols-3">{atalhos.map(({href,titulo,descricao,Icon})=><li key={href} className="min-w-0">
      <Link href={href} className="flex h-full min-w-0 items-center gap-3 rounded-xl border border-[#E7E1D2] p-3 text-marinho hover:border-ouro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marinho">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#F6F3EC]"><Icon size={19} aria-hidden /></span>
        <span className="min-w-0 flex-1"><span className="block text-sm font-bold">{titulo}</span><span className="mt-1 block break-words text-xs text-slate-700">{descricao}</span></span>
        <ArrowRight size={16} className="shrink-0" aria-hidden />
      </Link>
    </li>)}</ul>
  </section>
}
