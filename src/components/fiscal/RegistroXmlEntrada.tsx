'use client'

import { useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ClipboardCheck, Download } from 'lucide-react'
import { Nome, Numero, Valor, usePrivacidade } from '@/components/privacidade/Privacidade'
import { ocultaNome, ocultaTudo } from '@/lib/privacidade'
import { resumirHistoricoFiscalCsv } from '@/lib/central/fiscal-historico-resumo'
import { lerVinculosEntradaFiscal, registrarEntradaFiscal } from '@/actions/fiscal-entrada'
import { conferirRegistroFiscal, normalizarSkuFiscal, type ContextoRegistroFiscal, type VinculoFiscal } from '@/lib/central/fiscal-registro'
import { LIMITE_REGISTRO_NFE, type PreviaNfeEntrada } from '@/lib/central/nfe-entrada'

const moeda=(centavos:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(centavos/100)
const dataHora=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'})
const card='space-y-3 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-6'
const botao='rounded-xl bg-marinho px-4 py-2.5 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marinho disabled:opacity-50'

export function RegistroXmlEntrada({nota,arquivo,contexto}:{nota:PreviaNfeEntrada;arquivo:File;contexto:ContextoRegistroFiscal}){
  const router=useRouter()
  const privado=ocultaNome(usePrivacidade().nivel)
  const lista=useId()
  const [vinculos,setVinculos]=useState<Record<number,string>>({})
  const [enviando,setEnviando]=useState(false)
  const [resultado,setResultado]=useState<{ok:boolean;mensagem:string}|null>(null)
  let impedimento=''
  try{conferirRegistroFiscal(nota,contexto.empresa?.cnpj)}catch(e){
    impedimento=e instanceof Error?e.message:'Não foi possível conferir os dados da empresa.'
  }
  if(!impedimento&&arquivo.size>LIMITE_REGISTRO_NFE)impedimento='Arquivos acima de 700 KB podem ser conferidos nesta tela, mas ainda não podem ser registrados.'
  const skus=new Map<string,{sku:string;nome:string}|null>()
  for(const p of contexto.produtos){
    if(!p.sku_interno?.trim()||p.sku_interno.trim().length>100)continue
    const sku=p.sku_interno.trim()
    const key=normalizarSkuFiscal(sku)
    skus.set(key,skus.has(key)?null:{sku,nome:p.nome})
  }
  if(!impedimento&&skus.size===0)impedimento='Cadastre ao menos um produto ativo com SKU interno.'
  const confirmados=nota.itens.filter(i=>skus.get(normalizarSkuFiscal(vinculos[i.numero]??''))).length
  const encerrado=resultado?.ok===true
  async function registrar(){
    if(privado||impedimento||confirmados!==nota.itens.length||enviando||encerrado)return
    setEnviando(true)
    setResultado(null)
    try{
      const form=new FormData()
      form.set('xml',arquivo,'nota.xml')
      form.set('vinculos',JSON.stringify(nota.itens.map(i=>[i.numero,vinculos[i.numero].trim()])))
      const r=await registrarEntradaFiscal(form)
      setResultado(r)
      if(r.ok)router.refresh()
    }catch{
      setResultado({ok:false,mensagem:'Não foi possível confirmar o registro. Confira o histórico antes de tentar novamente.'})
    }finally{setEnviando(false)}
  }
  return <section className={card} aria-labelledby={lista+'-titulo'}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id={lista+'-titulo'} className="flex items-center gap-2 text-xl font-bold text-marinho"><ClipboardCheck size={21} aria-hidden/> Registrar conferência</h2>
      <span className="rounded-full bg-ouro-claro px-3 py-1 text-xs font-semibold text-marinho">Registro interno</span>
    </div>
    <p className="text-sm text-[#3B4656]">O registro guarda os dados conferidos e os SKUs vinculados. Não é escrituração, não consulta a SEFAZ e não movimenta estoque nem contas a pagar.</p>
    {contexto.empresa&&<p className="break-words rounded-xl bg-[#F6F3EC] p-3 text-sm text-marinho"><strong>Empresa cadastrada:</strong> <Nome>{contexto.empresa.nome}</Nome>{!impedimento&&' · CNPJ do destinatário confere'}</p>}
    {privado?<p role="status" className="rounded-xl bg-[#F6F3EC] p-3 text-sm text-marinho">Nomes e identificadores estão ocultos. Para conferir os vínculos e registrar, deixe o modo de privacidade em “Tudo visível”.</p>:impedimento?<p role="status" className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">{impedimento}</p>:<>
      <p className="text-sm font-semibold text-marinho">{confirmados} de {nota.itens.length} itens com SKU válido</p>
      <datalist id={lista}>{[...skus.values()].map(p=>p&&<option key={p.sku} value={p.sku} label={p.nome}/>)}</datalist>
      <form onSubmit={e=>{e.preventDefault();void registrar()}} className="space-y-3">
        <fieldset disabled={enviando||encerrado} className="space-y-2">
          <legend className="sr-only">Vínculos com produtos do catálogo</legend>
          {nota.itens.map(i=>{
            const texto=vinculos[i.numero]??''
            const produto=skus.get(normalizarSkuFiscal(texto))
            return <div key={i.numero} className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-2 sm:items-center">
              <div className="min-w-0 break-words text-sm"><p className="font-semibold text-marinho">{i.numero}. {i.nome}</p><p className="text-xs text-[#5B6472]">Código no XML: {i.codigo}</p></div>
              <label className="min-w-0 space-y-1 text-xs font-semibold text-marinho">
                <span>SKU interno do item {i.numero}</span>
                <input type="text" list={lista} maxLength={100} value={texto} autoComplete="off"
                  aria-invalid={!!texto.trim()&&!produto} aria-describedby={lista+'-'+i.numero}
                  onChange={e=>{setResultado(null);setVinculos(a=>({...a,[i.numero]:e.target.value}))}}
                  className="block w-full rounded-lg border border-[#8A8270] px-3 py-2 text-sm font-normal focus-visible:outline-marinho"
                  placeholder="Digite ou selecione o SKU"/>
                <span id={lista+'-'+i.numero} className={produto?'break-words text-emerald-800':'break-words text-[#5B6472]'}>
                  {produto?.nome??(produto===null?'SKU repetido no catálogo':texto.trim()?'SKU não encontrado':'Use o SKU cadastrado no seu catálogo.')}
                </span>
              </label>
            </div>
          })}
        </fieldset>
        <p className="text-xs text-[#5B6472]">Ao registrar, o XML é enviado para validação. O arquivo original não é armazenado.</p>
        <button type="submit" className={botao} disabled={enviando||encerrado||confirmados!==nota.itens.length}>
          {enviando?'Registrando…':encerrado?'Conferência registrada':'Registrar conferência'}
        </button>
      </form>
    </>}
    {!privado&&resultado&&<p role={resultado.ok?'status':'alert'} className={'rounded-xl p-3 text-sm font-semibold '+(resultado.ok?'bg-emerald-50 text-emerald-900':'bg-red-50 text-red-800')}>{resultado.mensagem}</p>}
  </section>
}

function Detalhes({id}:{id:string}){
  const [vinculos,setVinculos]=useState<VinculoFiscal[]|null>(null)
  const [lendo,setLendo]=useState(false)
  const [erro,setErro]=useState('')
  if(vinculos)return <ol className="mt-2 space-y-1 text-xs text-[#3B4656]" aria-label="Vínculos registrados">{vinculos.map(v=><li key={v.numero} className="break-words">Item {v.numero}: <strong>{v.sku}</strong> · {v.nome}</li>)}</ol>
  async function ler(){
    setLendo(true);setErro('')
    try{
      const r=await lerVinculosEntradaFiscal(id)
      if(!r)throw new Error()
      setVinculos(r)
    }catch{setErro('Não foi possível carregar os vínculos.')}
    finally{setLendo(false)}
  }
  return <div className="mt-2">
    <button type="button" disabled={lendo} onClick={()=>void ler()} className="rounded p-1 text-xs font-semibold text-marinho underline">
      {lendo?'Carregando…':'Ver SKUs registrados'}
    </button>
    {erro&&<p role="alert" className="text-xs text-red-800">{erro}</p>}
  </div>
}

function baixarResumo(registros:ContextoRegistroFiscal['registros']){
  const arquivo=new Blob(['\uFEFF',resumirHistoricoFiscalCsv(registros)],{type:'text/csv;charset=utf-8'})
  const url=URL.createObjectURL(arquivo)
  const link=document.createElement('a')
  link.href=url
  link.download='resumo-conferencias-fiscais.csv'
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(()=>URL.revokeObjectURL(url),1000)
}

export function HistoricoXmlEntrada({registros}:{registros:ContextoRegistroFiscal['registros']}){
  const {nivel}=usePrivacidade()
  const privado=ocultaNome(nivel)
  const tudoOculto=ocultaTudo(nivel)
  return <section className={card} aria-label="Últimos registros fiscais">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-bold text-marinho">Últimas conferências</h2>
      {!tudoOculto&&registros.length>0&&<button type="button" className={botao+' flex items-center gap-2'} onClick={()=>baixarResumo(registros)}>
        <Download size={16} aria-hidden/> Baixar resumo sem identificadores
      </button>}
    </div>
    {tudoOculto?<p className="text-sm text-[#3B4656]">O histórico fica oculto neste nível de privacidade.</p>:<>
      <p className="text-xs text-[#5B6472]">Até 15 registros internos, do mais recente ao mais antigo. O CSV reúne apenas o total de conferências por mês e ambiente.</p>
      {registros.length?<ul className="divide-y divide-slate-200">{registros.map(r=><li className="py-3" key={r.id}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="min-w-0 break-words text-sm font-semibold text-marinho">NF-e <Nome>{Number(r.numero)}</Nome> · <Nome>{r.emitente}</Nome></p>
          <span className="rounded-full bg-[#F6F3EC] px-2 py-1 text-xs text-marinho">{r.ambiente==='2'?'Homologação':'Produção indicada no XML'}</span>
        </div>
        <p className="mt-1 text-xs text-[#5B6472]">Registrada em {dataHora.format(new Date(r.criadoEm))} · Série <Nome>{Number(r.serie)}</Nome> · <Numero>{r.quantidadeItens}</Numero> {r.quantidadeItens===1?'item':'itens'} · <Valor>{moeda(r.totalCentavos)}</Valor></p>
        <p className="mt-1 break-all font-mono text-xs text-[#3B4656]"><Nome>{r.chave}</Nome></p>
        {!privado&&<Detalhes id={r.id}/>}
      </li>)}</ul>:<p className="text-sm text-[#3B4656]">Nenhuma conferência registrada.</p>}
    </>}
  </section>
}
