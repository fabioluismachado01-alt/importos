import { Nome, Numero, Valor } from '@/components/privacidade/Privacidade'
import type { ItemNfeEntrada, PreviaNfeEntrada } from '@/lib/central/nfe-entrada'
import { conferirCobrancaNfe, conferirItemNfe } from '@/lib/central/nfe-conferencia'

const moeda=(valor:number|bigint)=>{
 const centavos=BigInt(valor)
 return 'R$ '+(centavos/BigInt(100)).toLocaleString('pt-BR')+','+(centavos%BigInt(100)).toString().padStart(2,'0')
}
const data=(d:string)=>d.split('-').reverse().join('/')
const caixa='rounded-xl bg-[#F6F3EC] p-3 min-w-0'

export function ConferenciaItemXml({item}:{item:ItemNfeEntrada}){
 const r=conferirItemNfe(item)
 const extras=Object.entries({Frete:item.acrescimos.frete,Seguro:item.acrescimos.seguro,Desconto:item.acrescimos.desconto,'Outras despesas':item.acrescimos.outras})
 return <details className="mt-2 rounded-lg border border-slate-200 px-3 py-2 text-xs sm:col-span-2">
  <summary className="cursor-pointer font-semibold text-marinho">Conferir valor e unidade do item <Numero>{item.numero}</Numero></summary>
  <dl className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
   <div><dt>Unitário declarado no XML</dt><dd className="break-words font-semibold">{item.unitarioDeclarado===null?'Não informado':<Valor>{'R$ '+item.unitarioDeclarado.replace('.',',')+' / '+item.unidade}</Valor>}</dd></div>
   <div><dt>Unitário bruto calculado (total ÷ quantidade)</dt><dd className="break-words font-semibold"><Valor>{'R$ '+r.calculado.replace('.',',')+' / '+item.unidade}</Valor></dd></div>
   {extras.filter(([,v])=>v!==null).map(([k,v])=><div key={k}><dt>{k} informado no item</dt><dd className="font-semibold"><Valor>{moeda(v!)}</Valor></dd></div>)}
  </dl>
  {r.divergeUnitario&&<p className="mt-2 rounded-lg bg-amber-50 p-2 text-amber-900">O unitário declarado × quantidade não confere com o valor dos produtos nesta linha. Verifique o arredondamento ou o documento.</p>}
  {r.exigeConversao&&<p className="mt-2 rounded-lg bg-amber-50 p-2 text-amber-900">Unidade de compra ou quantidade fracionária: confirme a conversão antes de usar no estoque.</p>}
  <p className="mt-2 text-[#5B6472]">Valor comercial informado ou calculado. Não é custo de estoque: frete, descontos, impostos e conversão não foram incorporados.</p>
 </details>
}

export function ConferenciaCobrancaXml({nota}:{nota:PreviaNfeEntrada}){
 const r=conferirCobrancaNfe(nota)
 const f=nota.cobranca?.fatura
 return <section aria-label="Cobrança e parcelas" className="space-y-3 rounded-xl border border-[#E7E1D2] p-3 sm:p-4">
  <div>
   <h3 className="font-bold text-marinho">Cobrança e parcelas</h3>
   <p className="mt-1 text-xs text-[#5B6472]">Valores e vencimentos declarados no XML. Não comprovam pagamento nem criam contas a pagar.</p>
  </div>
  <dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
   <div className={caixa}><dt>Total da NF-e</dt><dd className="mt-1 break-words font-bold text-marinho"><Valor>{moeda(nota.totais.nota)}</Valor></dd></div>
   <div className={caixa}><dt>Líquido da fatura</dt><dd className="mt-1 break-words font-bold text-marinho">{r.liquido===null?'Não informado':<Valor>{moeda(r.liquido)}</Valor>}</dd></div>
   <div className={caixa}><dt>Soma das parcelas</dt><dd className="mt-1 break-words font-bold text-marinho">{r.parcelas.length?<Valor>{moeda(r.total)}</Valor>:'Sem parcelas no XML'}</dd></div>
  </dl>
  {f&&<p className="break-words text-xs text-[#3B4656]">Fatura <Nome>{f.numero||'sem número'}</Nome> · Original: {f.original===null?'não informado':<Valor>{moeda(f.original)}</Valor>} · Desconto: {f.desconto===null?'não informado':<Valor>{moeda(f.desconto)}</Valor>}</p>}
  {r.pendencias.length?<div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
   <p className="font-semibold">Pontos para conferir</p>
   <ul className="mt-1 list-disc space-y-1 pl-4 text-xs">{r.pendencias.map(p=><li key={p}>{p}</li>)}</ul>
  </div>:<p className="rounded-lg bg-emerald-50 p-2 text-xs font-semibold text-emerald-900">Os valores e vencimentos declarados passaram nesta conferência.</p>}
  {r.parcelas.length>0&&<ol className="divide-y divide-slate-200 text-sm" aria-label="Parcelas do XML">{r.parcelas.map((p,i)=>
   <li key={i} className="grid gap-1 py-2 sm:grid-cols-[1fr_auto_auto] sm:gap-4">
    <span className="min-w-0 break-words font-semibold text-marinho">Parcela <Numero>{i+1}</Numero>{p.numero&&<> · <Nome>{p.numero}</Nome></>}</span>
    <span className="text-[#3B4656]">{p.vencimento?'Vence em '+data(p.vencimento):'Vencimento não informado'}</span>
    <span className="break-words font-mono font-semibold text-marinho"><Valor>{moeda(p.centavos)}</Valor></span>
   </li>)}</ol>}
 </section>
}
