'use client'

import { useCallback, useState, useSyncExternalStore, type FormEvent } from 'react'
import { ETAPAS_IMPORTACAO, lerOperacoesImportacao, resumoOperacao, salvarOperacaoImportacao, type OperacaoImportacao, type EtapaImportacao, type ModalidadeOperacao } from '@/lib/central/operacoes-importacao'
import { Quantidade } from '@/components/central/Numeros'
import { GradeKpi, KpiCockpit, PainelCockpit } from '@/components/central/ui'

const EVENTO = 'central-operacoes-importacao'
const BLOQUEADO = '__indisponivel__'
const CAMPO = 'mt-1 block min-w-0 w-full rounded-lg border border-[#8A8270] bg-white px-3 py-2 text-base'
const CARD = 'min-w-0 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-5'
const MODALIDADES:Record<ModalidadeOperacao,string> = {MARITIMA:'Marítima',AEREA:'Aérea',SIMPLIFICADA:'Simplificada'}
const servidor = () => null

type Editar = OperacaoImportacao|'novo'|null
function lerChave(chave:string) {
  try { return localStorage.getItem(chave) }
  catch { return BLOQUEADO }
}

export function PainelImportacoesView({chave,hoje}:{chave:string;hoje:string}) {
  const subscribe=useCallback((fn:()=>void)=>{
    function noStorage(e:StorageEvent) { if(e.key===chave||e.key===null) fn() }
    window.addEventListener('storage',noStorage)
    window.addEventListener(EVENTO,fn)
    return ()=>{window.removeEventListener('storage',noStorage);window.removeEventListener(EVENTO,fn)}
  },[chave])
  const ler=useCallback(()=>lerChave(chave),[chave])
  const raw=useSyncExternalStore(subscribe,ler,servidor)
  const [editor,setEditor]=useState<Editar>(null)
  const [erro,setErro]=useState('')
  const [mensagem,setMensagem]=useState('')
  let dados:OperacaoImportacao[]=[]
  let leitura=''
  try {
    if(raw===BLOQUEADO)throw new Error('O navegador bloqueou o armazenamento local.')
    dados=lerOperacoesImportacao(raw)
  } catch(e) { leitura=e instanceof Error?e.message:'Não foi possível abrir os registros locais.' }

  const concluidas=dados.filter(x=>resumoOperacao(x,hoje).concluida).length
  const atrasadas=dados.filter(x=>resumoOperacao(x,hoje).atrasada).length
  const prazosHoje=dados.filter(x=>resumoOperacao(x,hoje).hoje).length
  const atual=editor&&editor!=='novo'?editor:null
  function aplicar(alterar:(atuais:OperacaoImportacao[])=>OperacaoImportacao[], texto:string) {
    setErro('');setMensagem('')
    try {
      const nova=alterar(lerOperacoesImportacao(localStorage.getItem(chave)))
      localStorage.setItem(chave,JSON.stringify(nova))
      window.dispatchEvent(new Event(EVENTO))
      setMensagem(texto)
      return true
    } catch(e){setErro(e instanceof Error?e.message:'Não foi possível salvar neste navegador.');return false}
  }
  function enviar(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f=new FormData(e.currentTarget),titulo=String(f.get('marco')??'').trim(),data=String(f.get('data')??'')
    const ok=aplicar(lista=>{
      const antiga=atual?lista.find(x=>x.id===atual.id):null
      if(atual&&!antiga)throw new Error('A operação não está mais disponível neste navegador.')
      return salvarOperacaoImportacao(lista,{
        id:antiga?.id??crypto.randomUUID(),referencia:f.get('referencia'),modalidade:f.get('modalidade'),
        feitas:antiga?.feitas??[],marco:titulo||data?{titulo,data}:null,
      })
    },'Operação salva neste navegador.')
    if(ok)setEditor(null)
  }
  function etapa(id:string,passo:EtapaImportacao,marcada:boolean) {
    aplicar(lista=>{
      const op=lista.find(x=>x.id===id)
      if(!op)throw new Error('A operação não está mais disponível neste navegador.')
      const feitas=marcada?[...new Set([...op.feitas,passo])]:op.feitas.filter(x=>x!==passo)
      return salvarOperacaoImportacao(lista,{...op,feitas})
    },marcada?'Etapa marcada.':'Etapa reaberta.')
  }
  return <div className="space-y-4">
    <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">Acompanhamento manual, salvo somente neste navegador para este login. Não sincroniza nem confirma prazos externos. Use referências internas, sem anexar documentos ou inserir dados sensíveis.</p>
    {leitura?<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-900">{leitura}</p>:<>
      <PainelCockpit aria-label="Resumo das operações">
        <GradeKpi>
          <KpiCockpit rotulo="Em andamento" destaque tom="ouro" valor={<Quantidade valor={dados.length-concluidas} />} />
          <KpiCockpit rotulo="Marcos hoje" valor={<Quantidade valor={prazosHoje} />} />
          <KpiCockpit rotulo="Marcos vencidos" tom={atrasadas?'negativo':'normal'} valor={<Quantidade valor={atrasadas} />} />
          <KpiCockpit rotulo="Concluídas" valor={<Quantidade valor={concluidas} />} />
        </GradeKpi>
      </PainelCockpit>
      <button type="button" className="rounded-[10px] bg-marinho px-4 py-2 text-sm font-bold text-white" onClick={()=>{setErro('');setMensagem('');setEditor('novo')}}>Nova operação</button>
      {editor&&<form key={atual?.id??'novo'} className={CARD+' space-y-3'} onSubmit={enviar}>
        <h2 className="font-bold text-marinho">{atual?'Editar operação':'Nova operação'}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold">Referência da operação<input id="editor-operacao" className={CAMPO} name="referencia" maxLength={70} required defaultValue={atual?.referencia} /></label>
          <label className="text-sm font-semibold">Modalidade<select className={CAMPO} name="modalidade" defaultValue={atual?.modalidade??'MARITIMA'}>{Object.entries(MODALIDADES).map(([v,x])=><option key={v} value={v}>{x}</option>)}</select></label>
          <label className="text-sm font-semibold">Próximo marco (opcional)<input className={CAMPO} name="marco" maxLength={100} placeholder="Ex.: Chegada ao porto" defaultValue={atual?.marco?.titulo} /></label>
          <label className="min-w-0 text-sm font-semibold">Data prevista<input className={CAMPO} name="data" type="date" min="2000-01-01" max="2099-12-31" defaultValue={atual?.marco?.data} /></label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="rounded-[10px] bg-marinho px-4 py-2 text-sm font-bold text-white">Salvar operação</button>
          <button type="button" className="rounded-lg border border-[#8A8270] px-4 py-2 text-sm font-bold text-marinho" onClick={()=>{setEditor(null);setErro('')}}>Cancelar</button>
        </div>
      </form>}
      {erro&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-900">{erro}</p>}
      {mensagem&&<p role="status" className="text-sm font-semibold text-emerald-900">{mensagem}</p>}
      {!dados.length?<p className="text-sm text-[#3B4656]">Nenhuma operação neste navegador.</p>:<ul className="grid gap-3 lg:grid-cols-2">
        {dados.map(op=>{
          const s=resumoOperacao(op,hoje)
          return <li key={op.id} className={CARD+' space-y-3'}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#7A5E0C]">{MODALIDADES[op.modalidade]}</p>
                <h2 className="break-words text-lg font-bold text-marinho">{op.referencia}</h2>
              </div>
              <button type="button" className="rounded-lg border border-[#8A8270] px-3 py-2 text-xs font-bold text-marinho" aria-label={'Editar '+op.referencia} onClick={()=>{setErro('');setEditor(op);requestAnimationFrame(()=>document.getElementById('editor-operacao')?.focus())}}>Editar</button>
            </div>
            <div className="rounded-xl bg-[#F6F3EC] p-3 text-sm">
              <p className="font-bold text-marinho">{s.concluida?'Concluída':'Próxima etapa: '+s.proxima?.titulo}</p>
              <progress aria-label={'Progresso de '+op.referencia} value={s.progresso} max={ETAPAS_IMPORTACAO.length} className="mt-2 h-2 w-full accent-[#C9A227]" />
              {!s.concluida&&<p className={(s.atrasada?'font-semibold text-red-900':s.hoje?'font-semibold text-amber-950':'text-[#3B4656]')+' mt-2 break-words'}>
                {op.marco ? (s.atrasada?'Marco vencido: ':s.hoje?'Marco de hoje: ':'Marco previsto: ')+op.marco.titulo+' · '+op.marco.data.split('-').reverse().join('/') : 'Sem marco informado.'}
              </p>}
            </div>
            <fieldset className="space-y-1 text-sm">
              <legend className="mb-1 font-semibold text-marinho">Etapas da operação</legend>
              {ETAPAS_IMPORTACAO.map(p=><label key={p.id} className="flex items-center gap-2 rounded-lg border border-slate-200 px-2 py-2">
                <input type="checkbox" className="size-4 shrink-0 accent-marinho" checked={op.feitas.includes(p.id)} onChange={e=>etapa(op.id,p.id,e.target.checked)} />{p.titulo}
              </label>)}
            </fieldset>
          </li>
        })}
      </ul>}
    </>}
  </div>
}
