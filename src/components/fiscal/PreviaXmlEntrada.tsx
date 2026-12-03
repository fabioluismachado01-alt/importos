'use client'

import { useRef, useState } from 'react'
import { FileCheck2, ShieldCheck, Upload } from 'lucide-react'
import { SimulacaoEntradaXml } from './SimulacaoEntradaXml'
import { ConferenciaCobrancaXml, ConferenciaItemXml } from './ConferenciaXmlEntrada'
import { HistoricoXmlEntrada, RegistroXmlEntrada } from './RegistroXmlEntrada'
import { Nome, Numero, Valor, usePrivacidade } from '@/components/privacidade/Privacidade'
import { ocultaTudo } from '@/lib/privacidade'
import { Dinheiro, Quantidade } from '@/components/central/Numeros'
import { GradeKpi, KpiCockpit, PainelCockpit, TabelaERP } from '@/components/central/ui'
import type { ContextoRegistroFiscal } from '@/lib/central/fiscal-registro'
import { decodificarXmlNfe, lerPreviaNfe, LIMITE_PREVIA_NFE, type PreviaNfeEntrada } from '@/lib/central/nfe-entrada'

const dinheiro=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'})
const moeda=(c:number)=>dinheiro.format(c/100)
const data=(d:string)=>d.split('-').reverse().join('/')
const coluna='bg-[#F6F3EC] p-3 rounded-xl min-w-0'

export function PreviaXmlEntrada({contexto}:{contexto:ContextoRegistroFiscal|null}){
 const [nota,setNota]=useState<PreviaNfeEntrada|null>(null)
 const [erro,setErro]=useState('')
 const [arquivo,setArquivo]=useState<File|null>(null)
 const [lendo,setLendo]=useState(false)
 const etapa=useRef(0)
 const tudoOculto=ocultaTudo(usePrivacidade().nivel)
 async function abrir(file?:File){
  const ticket=++etapa.current
  setNota(null);setErro('');setArquivo(null);setLendo(Boolean(file))
  if(!file)return
  try{
   if(file.size>LIMITE_PREVIA_NFE)throw new RangeError('O arquivo precisa ter até 1 MB.')
   const resultado=lerPreviaNfe(decodificarXmlNfe(await file.arrayBuffer()))
   if(ticket===etapa.current){setNota(resultado);setArquivo(file)}
  }catch(e){if(ticket===etapa.current)setErro(e instanceof Error?e.message:'Não foi possível ler o XML.')}
  finally{if(ticket===etapa.current)setLendo(false)}
 }
 return <div className="space-y-4">
  <section className="rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-6">
   <label className="inline-block cursor-pointer text-sm font-bold text-marinho">
    <input type="file" accept=".xml,application/xml,text/xml" onChange={e=>void abrir(e.target.files?.[0])} className="peer sr-only"/>
    <span className="flex items-center gap-2 rounded-xl border border-slate-300 p-3 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-marinho"><Upload size={18} aria-hidden/> Selecionar XML da NF-e</span>
   </label>
   <p className="mt-2 flex items-start gap-2 text-xs text-[#3B4656]"><ShieldCheck size={16} className="shrink-0 text-[#7A5E0C]" aria-hidden/> {contexto?'Selecionar o arquivo não envia o XML. Ele só sai do navegador se você registrar a conferência.':'O arquivo fica no navegador.'} Esta tela não grava no estoque nem no financeiro.</p>
   {lendo&&<p role="status" className="mt-2 text-sm">Conferindo o XML…</p>}
   {erro&&<p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-800">{erro}</p>}
  </section>
  {nota&&tudoOculto&&<p role="status" className="rounded-xl bg-white p-3 text-sm text-marinho">A prévia está oculta neste nível de privacidade.</p>}
  {nota&&!tudoOculto&&<section aria-label="Prévia da NF-e" className="space-y-4 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-6">
   <div className="flex flex-wrap items-start justify-between gap-2">
    <div className="min-w-0"><h2 className="flex items-center gap-2 text-xl font-bold text-marinho"><FileCheck2 size={21} aria-hidden/> NF-e <Nome>{Number(nota.numero)}</Nome> · Série <Nome>{Number(nota.serie)}</Nome></h2>
     <p className="mt-1 break-all text-xs text-[#5B6472]"><Nome>{arquivo?.name}</Nome></p></div>
    <span className="rounded-full bg-ouro-claro px-3 py-1 text-xs font-bold text-marinho">{nota.ambiente==='2'?'Homologação':'Ambiente indicado: produção'}</span>
   </div>
   <p role="status" className="rounded-xl bg-[#F6F3EC] p-3 text-sm text-slate-800">
    {nota.protocolo?.declaraAutorizacao?'O XML informa protocolo de autorização.':'Este XML não informa um protocolo de autorização reconhecido nesta prévia.'} A assinatura e a situação atual na SEFAZ não foram verificadas.
   </p>
   <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
    <div className={coluna}><dt className="text-xs font-semibold text-[#3B4656]">Emitente</dt><dd className="break-words font-bold text-marinho"><Nome>{nota.emitente}</Nome></dd><dd className="mt-1 break-all font-mono text-xs"><Nome>{nota.docEmitente}</Nome></dd></div>
    <div className={coluna}><dt className="text-xs font-semibold text-[#3B4656]">Destinatário</dt><dd className="break-words font-bold text-marinho"><Nome>{nota.destinatario||'Não informado'}</Nome></dd><dd className="mt-1 break-all font-mono text-xs"><Nome>{nota.docDestinatario}</Nome></dd></div>
    <div className={coluna}><dt className="text-xs font-semibold text-[#3B4656]">Emissão</dt><dd className="font-bold text-marinho">{data(nota.emissao)}</dd><dd className="mt-1 break-words text-xs"><Nome>{nota.natureza}</Nome></dd></div>
    <div className={coluna+' sm:col-span-3'}><dt className="text-xs font-semibold text-[#3B4656]">Chave de acesso</dt><dd className="break-all font-mono text-sm text-marinho"><Nome>{nota.chave}</Nome></dd></div>
   </dl>
   <PainelCockpit aria-label="Totais da nota" className="!p-3 sm:!p-4">
    <GradeKpi>
     <KpiCockpit rotulo="Total da nota" destaque tom="ouro" valor={<Dinheiro centavos={nota.totais.nota} compacto="nunca" />} />
     <KpiCockpit rotulo="Total dos produtos" valor={<Dinheiro centavos={nota.totais.produtos} compacto="nunca" />} />
     <KpiCockpit rotulo="Frete" valor={<Dinheiro centavos={nota.totais.frete} compacto="nunca" />} />
     <KpiCockpit rotulo="Itens" valor={<Quantidade valor={nota.itens.length} />} />
    </GradeKpi>
   </PainelCockpit>
   {nota.diferencaProdutos!==0&&<p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Os itens que compõem o total diferem do total de produtos informado em <Valor>{moeda(nota.diferencaProdutos)}</Valor>. Confira antes de usar a nota.</p>}
   <details className="rounded-xl border border-[#E7E1D2] p-3 text-sm"><summary className="cursor-pointer font-semibold text-marinho">Ver descontos, despesas e impostos informados</summary>
    <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{Object.entries({Seguro:nota.totais.seguro,Desconto:nota.totais.desconto,'Outras despesas':nota.totais.outras,ICMS:nota.totais.icms,IPI:nota.totais.ipi,PIS:nota.totais.pis,COFINS:nota.totais.cofins}).map(([k,v])=><div key={k} className={coluna}><dt className="text-xs">{k}</dt><dd className="break-words font-bold text-marinho"><Valor>{moeda(v)}</Valor></dd></div>)}</dl>
    <p className="mt-2 text-xs text-[#5B6472]">Valores declarados no XML. Os impostos exibidos não devem ser somados novamente ao total da nota.</p>
   </details>
   <ConferenciaCobrancaXml nota={nota}/>
   <div><h3 className="mb-2 font-bold text-[#0B1F3A]">Itens da nota</h3>
    <TabelaERP rotulo="Itens da nota" alturaMax="34rem">
     <thead><tr><th className="n">#</th><th>Produto</th><th>Código</th><th>NCM</th><th>CFOP</th><th className="n">Quantidade</th><th className="n">Total</th><th>Conferência</th></tr></thead>
     <tbody>{nota.itens.map(i=><tr key={i.numero}>
      <td className="n"><Numero>{i.numero}</Numero></td>
      <td className="min-w-[12rem] font-semibold text-[#0B1F3A]"><Nome>{i.nome}</Nome>{!i.somaNoTotal&&<span className="block text-xs font-normal text-[#9A5B00]">Não compõe o total de produtos</span>}</td>
      <td className="num text-xs"><Nome>{i.codigo}</Nome></td>
      <td className="num text-xs"><Nome>{i.ncm}</Nome></td>
      <td className="num text-xs"><Nome>{i.cfop}</Nome></td>
      <td className="n"><Numero>{i.quantidade.replace('.',',')}</Numero> <span className="font-sans text-xs font-normal">{i.unidade}</span></td>
      <td className="n"><Dinheiro centavos={i.totalCentavos} compacto="nunca" /></td>
      <td className="min-w-[14rem]"><ConferenciaItemXml item={i}/></td>
     </tr>)}</tbody>
     <tfoot><tr><td colSpan={6}>Soma dos itens que compõem o total</td><td className="n"><Dinheiro centavos={nota.itens.filter(i=>i.somaNoTotal).reduce((t,i)=>t+Number(i.totalCentavos),0)} compacto="nunca" /></td><td /></tr></tfoot>
    </TabelaERP>
   </div>
  </section>}
  {nota&&<SimulacaoEntradaXml nota={nota} contexto={contexto}/>}
  {contexto&&nota&&arquivo&&<RegistroXmlEntrada nota={nota} arquivo={arquivo} contexto={contexto}/>}
  {contexto&&<HistoricoXmlEntrada registros={contexto.registros}/>}
 </div>
}
