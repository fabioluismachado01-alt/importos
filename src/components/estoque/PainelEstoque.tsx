import Link from 'next/link'
import { ArrowDownToLine, ArrowRight, ArrowUpFromLine, Boxes, Layers3, PackageCheck } from 'lucide-react'

export type DiaEstoque = { data: string; entrada: number; saida: number }
const formatar = new Intl.NumberFormat('pt-BR')
const dataBr = (d: string) => d.slice(5).split('-').reverse().join('/')

export function PainelEstoque({ dias, unidades, skus }: { dias: DiaEstoque[]; unidades: number; skus: number }) {
  const entradas=dias.reduce((s,d)=>s+d.entrada,0)
  const saidas=dias.reduce((s,d)=>s+d.saida,0)
  const max=Math.max(1,...dias.flatMap(d=>[d.entrada,d.saida]))
  const cards=[
    { label:'Unidades em estoque', valor:unidades, Icon:Boxes, nota:'Saldo atual registrado' },
    { label:'SKUs com saldo', valor:skus, Icon:Layers3, nota:'Produtos com unidades disponíveis' },
    { label:'Entradas', valor:entradas, Icon:ArrowDownToLine, nota:'Unidades nos últimos 7 dias' },
    { label:'Saídas', valor:saidas, Icon:ArrowUpFromLine, nota:'Unidades nos últimos 7 dias' },
  ]
  return <div className="space-y-4">
    <header className="rounded-3xl border-t-2 border-ouro bg-gradient-to-br from-marinho to-marinho-2 p-5 text-white shadow-sm sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full border border-ouro/50 bg-white/5 px-3 py-1 text-xs font-bold tracking-wide text-ouro"><PackageCheck size={15} aria-hidden/> Estoque próprio</p>
          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-4xl">Movimentações e inventário</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-200">Acompanhe unidades, lotes e custo PEPS. Os registros aqui não alteram o estoque dos canais.</p>
        </div>
        <div className="flex flex-wrap gap-2">
        <Link href="/estoque/mercado-livre" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-ouro px-4 text-sm font-bold text-marinho hover:bg-ouro-claro">
          Baixas do Mercado Livre <ArrowRight size={16} aria-hidden/>
        </Link>
        <Link href="/estoque/vendas" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-ouro/60 px-4 text-sm font-bold text-ouro hover:bg-white/10">
          Baixar vendas por CSV <ArrowRight size={16} aria-hidden/>
        </Link>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {cards.map(({label,valor,Icon,nota})=><div key={label} className="min-w-0 rounded-2xl border border-white/15 bg-white/5 p-3 sm:p-4">
          <Icon className="text-ouro" size={18} aria-hidden/>
          <p className="mt-2 text-xs font-semibold text-slate-200">{label}</p>
          <p className="break-words font-mono text-xl font-bold text-white sm:text-2xl">{formatar.format(valor)}</p>
          <p className="mt-1 text-[11px] leading-snug text-slate-300">{nota}</p>
        </div>)}
      </div>
    </header>
    <figure className="rounded-2xl border border-[#E7E1D2] bg-white p-4 sm:p-5">
      <figcaption className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="font-bold text-marinho">Movimentação dos últimos 7 dias</h2><p className="mt-1 text-xs text-slate-600">Unidades registradas, incluindo ajustes de inventário.</p></div>
        <div className="flex gap-3 text-xs font-semibold text-slate-700"><span className="flex items-center gap-1.5"><i aria-hidden className="size-2.5 rounded-sm bg-ouro"/>Entradas</span><span className="flex items-center gap-1.5"><i aria-hidden className="size-2.5 rounded-sm bg-marinho"/>Saídas</span></div>
      </figcaption>
      {entradas+saidas===0?<p className="mt-4 rounded-xl bg-[#F6F3EC] p-3 text-center text-sm text-slate-700">Nenhuma movimentação registrada no período.</p>:
        <ul className="mt-4 grid grid-cols-7 gap-1 rounded-xl bg-[#FBFAF6] px-2 py-3 sm:gap-3 sm:px-4">
          {dias.map(d=><li key={d.data} className="min-w-0" aria-label={dataBr(d.data)+': '+d.entrada+' entradas e '+d.saida+' saídas'}>
            <div className="flex h-20 items-end justify-center gap-1 border-b border-[#E7E1D2]" title={d.entrada+' entradas · '+d.saida+' saídas'}>
              <div aria-hidden className="w-2.5 rounded-t bg-gradient-to-t from-ouro-escuro to-ouro sm:w-4" style={{height:(d.entrada/max*100)+'%'}}/>
              <div aria-hidden className="w-2.5 rounded-t bg-gradient-to-t from-marinho to-[#31577E] sm:w-4" style={{height:(d.saida/max*100)+'%'}}/>
            </div>
            <p className="mt-1 text-center text-[10px] font-semibold text-slate-700">{dataBr(d.data)}</p>
          </li>)}
        </ul>}
    </figure>
  </div>
}
