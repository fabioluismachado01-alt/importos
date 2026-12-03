'use client'

import { useEffect, useState } from 'react'
import { Clock3, CircleAlert, RefreshCw } from 'lucide-react'

import { estadoLocalRelevante, type EstadoInicialML, type ResultadoSyncML, type AtualizacaoSyncML } from '@/lib/central/status-sync-ml'
export type { EstadoInicialML } from '@/lib/central/status-sync-ml'
const eventoSync = 'central:ml-sync-status'
export function sinalizarSyncML(resultado:ResultadoSyncML) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent<AtualizacaoSyncML>(eventoSync,{detail:{resultado,instante:new Date().toISOString()}}))
}
const relogio = new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'})
const momento = new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})
const moeda = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'})
function dadosSelo(base:EstadoInicialML, local:AtualizacaoSyncML|null) {
  if(base.tipo==='desconectado') return { texto:'ML: sem conexão', cor:'text-[#5B6472]', detalhe:'Mercado Livre sem conexão ativa.' }
  if(local?.resultado==='sincronizando')return { texto:'ML: sincronizando', cor:'text-[#205495]', detalhe:'Sincronização em andamento.' }
  if(local?.resultado==='erro')return { texto:'ML: erro na sincronização', cor:'text-[#B42318]', detalhe:'A tentativa mais recente nesta sessão falhou.' }
  if(local?.resultado==='parcial')return { texto:'ML: sincronização parcial', cor:'text-[#855208]', detalhe:'A tentativa mais recente nesta sessão teve itens com erro.' }
  if(local?.resultado==='sucesso')return { texto:'ML: atualizado '+relogio.format(new Date(local.instante)), cor:'text-[#1F7A4D]', detalhe:'Sincronização concluída nesta sessão em '+momento.format(new Date(local.instante))+' (Brasília).' }
  if(base.tipo==='registrado')return { texto:'ML: registro '+momento.format(new Date(base.instante)), cor:'text-[#5B6472]', detalhe:'Último registro automático de sincronização entre as contas ativas (horário de Brasília).' }
  if(base.tipo==='semRegistro')return { texto:'ML: sem registro de sync', cor:'text-[#5B6472]', detalhe:'Há conexão ativa, mas não há registro automático de sincronização.' }
  return { texto:'ML: status indisponível', cor:'text-[#5B6472]', detalhe:'Não foi possível consultar o estado da conexão.' }
}

export function AppStatusBar({ml}:{ml:EstadoInicialML}) {
  const [agora,setAgora]=useState('')
  const [cotacao,setCotacao]=useState<string|null>(null)
  const [mlLocal,setMlLocal]=useState<AtualizacaoSyncML|null>(null)
  useEffect(()=>{
    const atualizar=()=>setAgora(relogio.format(new Date()))
    const primeiro=window.setTimeout(atualizar,0)
    const timer=window.setInterval(atualizar,15_000)
    const receber=(e:Event)=>setMlLocal((e as CustomEvent<AtualizacaoSyncML>).detail)
    window.addEventListener(eventoSync,receber)
    return ()=>{window.clearTimeout(primeiro);window.clearInterval(timer);window.removeEventListener(eventoSync,receber)}
  },[])
  useEffect(()=>{
    const ctl=new AbortController()
    async function buscar() {
      try {
        // Mesma fonte pública do cartão de dólar. Sem cookies ou referrer.
        const res=await fetch('https://economia.awesomeapi.com.br/last/USD-BRL',{signal:ctl.signal,credentials:'omit',referrerPolicy:'no-referrer'})
        if(!res.ok)throw new Error('Fonte indisponível')
        const dados=await res.json()
        const bid=Number(dados?.USDBRL?.bid)
        if(!Number.isFinite(bid)||bid<=0)throw new Error('Cotação inválida')
        if(!ctl.signal.aborted)setCotacao(moeda.format(bid))
      }catch{if(!ctl.signal.aborted)setCotacao(null)}
    }
    void buscar()
    const timer=window.setInterval(()=>void buscar(),300_000)
    return ()=>{ctl.abort();window.clearInterval(timer)}
  },[])
  const atual=estadoLocalRelevante(ml,mlLocal)
  const selo=dadosSelo(ml,atual)
  return <div role="region" aria-label="Status da Central" className="flex min-w-0 shrink-0 items-center gap-2 border-b border-[#E7E1D2] bg-[#F6F3EC] px-3 py-1.5 text-[11px] font-semibold md:px-6">
    <p role="status" title={selo.detalhe} className={'flex min-w-0 flex-1 items-center gap-1 '+selo.cor}>
      {atual?.resultado==='erro'||atual?.resultado==='parcial'?<CircleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true"/>:<RefreshCw className={'h-3 w-3 shrink-0'+(atual?.resultado==='sincronizando'?' motion-safe:animate-spin':'')} aria-hidden="true"/>}
      <span className="truncate">{selo.texto}</span>
    </p>
    {cotacao&&<p className="shrink-0 tabular-nums text-[#5B6472]" title="Dólar comercial · AwesomeAPI">USD {cotacao}</p>}
    <p title="Horário de Brasília" aria-label={agora?'Horário de Brasília: '+agora:undefined} className="flex shrink-0 items-center gap-1 tabular-nums text-[#5B6472]"><Clock3 className="h-3 w-3" aria-hidden="true"/>{agora||'--:--'}</p>
  </div>
}
