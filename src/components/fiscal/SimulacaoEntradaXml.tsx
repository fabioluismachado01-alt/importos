'use client'

import { useId,useState } from 'react'
import { Calculator } from 'lucide-react'
import { Nome, Numero, Valor, usePrivacidade } from '@/components/privacidade/Privacidade'
import { ocultaNome, ocultaTudo, ocultaValor } from '@/lib/privacidade'
import { montarChecklistEntradaNfe } from '@/lib/central/nfe-checklist'
import type { ContextoRegistroFiscal } from '@/lib/central/fiscal-registro'
import type { PreviaNfeEntrada } from '@/lib/central/nfe-entrada'
import { formatarValorSimulado,simularEntradaNfe,type EntradaSimulacaoNfe } from '@/lib/central/nfe-simulacao'

const vazio:EntradaSimulacaoNfe={sku:'',quantidade:'',custo:'',naoEstocavel:false,motivo:''}
const campo='mt-1 block w-full min-w-0 rounded-lg border border-[#8A8270] bg-white px-3 py-2 text-base font-normal text-marinho focus-visible:outline-marinho'
const quadro='min-w-0 rounded-xl bg-[#F6F3EC] p-3'
const data=(v:string|null)=>v?.split('-').reverse().join('/')??'Não informada'

export function SimulacaoEntradaXml({nota,contexto}:{nota:PreviaNfeEntrada;contexto:ContextoRegistroFiscal|null}){
 const skuId=useId()
 const {nivel}=usePrivacidade()
 const nomesOcultos=ocultaNome(nivel)
 const valoresOcultos=ocultaValor(nivel)
 const [dados,setDados]=useState<Record<number,EntradaSimulacaoNfe>>({})
 const [resultado,setResultado]=useState<ReturnType<typeof simularEntradaNfe>|null>(null)
 function editar(numero:number,parcial:Partial<EntradaSimulacaoNfe>){
  setDados(d=>({...d,[numero]:{...(d[numero]??vazio),...parcial}}))
  setResultado(null)
 }
 function baixarChecklist(){
  if(!resultado)return
  const url=URL.createObjectURL(new Blob([montarChecklistEntradaNfe(resultado)],{type:'text/plain;charset=utf-8'}))
  const link=document.createElement('a')
  link.href=url
  link.download='checklist-pendencias-entrada.txt'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 if(ocultaTudo(nivel))return <section className="rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-6" aria-label="Simulação da entrada da NF-e">
  <h2 className="text-xl font-bold text-marinho">Simular entrada da nota</h2>
  <p className="mt-2 text-sm text-[#3B4656]">A simulação fica oculta neste nível de privacidade. Os dados digitados continuam disponíveis ao trocar de nível.</p>
 </section>
 const skus=new Set(contexto?.produtos.flatMap(p=>p.sku_interno?.trim()?[p.sku_interno.trim()]:[])??[])
 return <section className="space-y-4 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-6" aria-label="Simulação da entrada da NF-e">
   <header className="rounded-xl border-t-2 border-ouro bg-marinho p-4 text-white">
    <p className="text-xs font-bold uppercase tracking-widest text-ouro">Estoque e financeiro · sem gravação</p>
    <h2 className="mt-2 flex items-center gap-2 text-xl font-bold"><Calculator size={21} aria-hidden/> Simular entrada da nota</h2>
    <p className="mt-2 text-sm text-slate-200">Veja as unidades e os custos informados para o estoque, lado a lado com as parcelas do XML. A simulação não envia dados nem cria lançamentos.</p>
   </header>
   <p className="text-sm text-[#3B4656]">
    Informe as unidades reais que entrariam no estoque e seu custo por unidade. O preço comercial do XML não preenche o custo. {contexto?'O SKU informado é conferido com o catálogo ativo.':'Nesta prévia, o SKU é informado por você e não é validado no catálogo.'}
   </p>
   <form className="space-y-3" onSubmit={e=>{
    e.preventDefault()
    setResultado(simularEntradaNfe(nota,dados,contexto?{cnpj:contexto.empresa?.cnpj??null,produtos:contexto.produtos}:undefined))
   }}>
    {!nomesOcultos&&skus.size>0&&<datalist id={skuId}>{[...skus].map(s=><option key={s} value={s}/>)}</datalist>}
    {nota.itens.map(i=>{
     const d=dados[i.numero]??vazio
     return <fieldset key={i.numero} className="min-w-0 space-y-2 rounded-xl border border-slate-200 p-3">
      <legend className="max-w-full break-words px-1 text-sm font-bold text-marinho">{i.numero}. <Nome>{i.nome}</Nome></legend>
      <p className="text-xs text-[#3B4656]">Código no XML: <Nome>{i.codigo}</Nome> · Compra: {i.quantidade.replace('.',',')} {i.unidade}</p>
      <label className="flex items-start gap-2 text-sm text-marinho">
       <input type="checkbox" className="mt-1" checked={d.naoEstocavel} onChange={e=>editar(i.numero,{naoEstocavel:e.target.checked,motivo:''})}/> Este item não entra no estoque
      </label>
      {!d.naoEstocavel&&<div className="grid gap-2 sm:grid-cols-3">
       <label className="min-w-0 text-xs font-semibold text-marinho">SKU do item {i.numero}<input className={campo} type={nomesOcultos?'password':'text'} autoComplete="off" value={d.sku} maxLength={100} list={!nomesOcultos&&skus.size?skuId:undefined} onChange={e=>editar(i.numero,{sku:e.target.value})}/></label>
       <label className="min-w-0 text-xs font-semibold text-marinho">Unidades do item {i.numero}<input className={campo} value={d.quantidade} maxLength={7} inputMode="numeric" onChange={e=>editar(i.numero,{quantidade:e.target.value})}/></label>
       <label className="min-w-0 text-xs font-semibold text-marinho">Custo por unidade do item {i.numero}<input className={campo} type={valoresOcultos?'password':'text'} autoComplete="off" value={d.custo} maxLength={16} inputMode="decimal" placeholder="Ex.: 12,3456" onChange={e=>editar(i.numero,{custo:e.target.value})}/></label>
      </div>}
      <label className="block text-xs font-semibold text-marinho">{d.naoEstocavel?'Motivo para não estocar':'Conversão ou diferença, se houver'} do item {i.numero}
       <input className={campo} type={nomesOcultos?'password':'text'} autoComplete="off" value={d.motivo} maxLength={160} placeholder={d.naoEstocavel?'Ex.: serviço':'Ex.: 2 caixas com 12 unidades cada'} onChange={e=>editar(i.numero,{motivo:e.target.value})}/>
      </label>
     </fieldset>
    })}
    <button type="submit" className="rounded-xl bg-marinho px-4 py-2.5 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marinho">Calcular simulação</button>
   </form>
   {resultado&&<div className="space-y-3" aria-label="Resultado da simulação">
    <p role="status" className="text-sm font-semibold text-marinho">Simulação calculada. Nenhum lançamento foi feito.</p>
    <div className="flex flex-wrap items-center gap-2">
     <button type="button" onClick={baixarChecklist} className="rounded-lg border border-marinho px-3 py-2 text-sm font-semibold text-marinho focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marinho">Baixar checklist de pendências</button>
     <span className="text-xs text-[#3B4656]">Arquivo local sem chave, nomes, CNPJ ou valores.</span>
    </div>
    <p className="text-xs text-[#3B4656]">Antes de qualquer lançamento real, ainda é preciso validar a nota na SEFAZ e confirmar recebimento, custos e cobrança.</p>
    {resultado.gerais.length>0&&<ul className="list-disc space-y-1 rounded-xl bg-amber-50 py-3 pl-8 pr-3 text-sm text-amber-900">{resultado.gerais.map(p=><li key={p}>{p}</li>)}</ul>}
    <div className="grid gap-2 sm:grid-cols-2">
     <section className={quadro} aria-label="Projeção no estoque">
      <h3 className="font-bold text-marinho">Projeção no estoque</h3>
      <p className="mt-1 break-words text-sm"><strong><Numero>{resultado.unidades.toLocaleString('pt-BR')}</Numero> unidades</strong> · <Valor>{formatarValorSimulado(resultado.totalEstoque,4)}</Valor></p>
      <p className="mt-1 text-xs">{resultado.estoqueCompleto?'Itens conferidos para simulação.':'Projeção parcial: confira as pendências antes de usar.'}</p>
      <ul className="mt-2 divide-y divide-slate-300 text-xs">{resultado.estoque.map(i=><li key={i.numero} className="break-words py-2">
       <p className="font-semibold">{i.numero}. <Nome>{i.nome}</Nome></p>
       {i.entrada&&<p className="mt-1">SKU <Nome>{i.entrada.sku}</Nome> · <Numero>{i.entrada.quantidade.toLocaleString('pt-BR')}</Numero> × <Valor>{formatarValorSimulado(i.entrada.custo,4)}</Valor> = <Valor>{formatarValorSimulado(i.entrada.subtotal,4)}</Valor>{i.entrada.motivo&&<> · <Nome>{i.entrada.motivo}</Nome></>}</p>}
       {i.exclusao&&<p>Sem estoque: <Nome>{i.exclusao}</Nome></p>}
       {i.pendencias.length>0&&<ul className="mt-1 list-disc space-y-1 pl-4 text-amber-900">{i.pendencias.map(p=><li key={p}>{p}</li>)}</ul>}
      </li>)}</ul>
     </section>
     <section className={quadro} aria-label="Projeção no contas a pagar">
      <h3 className="font-bold text-marinho">Projeção no contas a pagar</h3>
      {resultado.totalPagar!==null?<><p className="mt-1 break-words text-sm font-bold"><Valor>{formatarValorSimulado(resultado.totalPagar,2)}</Valor></p>
       <ol className="mt-2 space-y-2 text-xs">{resultado.parcelas.map(p=><li key={p.numero} className="break-words">Parcela <Nome>{p.numero}</Nome> · {data(p.vencimento)} · <strong><Valor>{formatarValorSimulado(BigInt(p.centavos),2)}</Valor></strong></li>)}</ol>
      </>:<><p className="mt-1 text-sm font-semibold text-amber-900">Sem projeção confirmada</p>
       <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-amber-900">{resultado.pendenciasFinanceiro.map(p=><li key={p}>{p}</li>)}</ul></>}
     </section>
    </div>
   </div>}
 </section>
}
