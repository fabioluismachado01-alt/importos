import { lerConta } from './contas'
import { z } from 'zod'
import { prazoBolsista } from './operacao'
export const modalidadesMentoria=['MENTORIA','BOLSISTA_CAMILA'] as const
export type ModalidadeMentoria=(typeof modalidadesMentoria)[number]
export const LIMITE_AULAS_MENTORIA=6
/** Mentoria: 6 aulas. Bolsista da Camila: aulas gratuitas, sem limite (null). */
export function limiteAulas(modalidade:string):number|null{
 return modalidade==='MENTORIA'?LIMITE_AULAS_MENTORIA:null
}
/** Confere se dá para registrar a próxima aula. `feitas` vem de men_aula (contagem derivada, sem contador próprio). */
export function proximaAula(modalidade:string,feitas:number,esperadas:number){
 if(feitas!==esperadas)return {ok:false as const,motivo:'CONTADOR' as const}
 const limite=limiteAulas(modalidade)
 if(limite!==null&&feitas>=limite)return {ok:false as const,motivo:'LIMITE' as const}
 return {ok:true as const,numero:feitas+1}
}
export const DIAS_ALERTA_MENTORIA=7
export function dataMentoria(valor:string){
 if(!/^(?:19\d{2}|20\d{2}|21\d{2})-\d{2}-\d{2}$/.test(valor))return null
 const d=new Date(valor+'T00:00:00Z')
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===valor?d:null
}
export function fimMentoria(inicio:Date,modalidade:ModalidadeMentoria){
 if(modalidade==='BOLSISTA_CAMILA')return new Date(prazoBolsista(inicio.toISOString().slice(0,10)).encerramento+'T00:00:00Z')
 const fim=new Date(inicio);fim.setUTCFullYear(fim.getUTCFullYear()+1);fim.setUTCDate(fim.getUTCDate()-1)
 return fim
}
export function diasRestantesMentoria(fim:Date,hoje:Date){
 return Math.round((fim.getTime()-hoje.getTime())/86_400_000)
}
export function hojeMentoria(){
 const partes=new Intl.DateTimeFormat('en-US',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date())
 const p=new Map(partes.map(v=>[v.type,v.value]))
 return new Date(Date.UTC(Number(p.get('year')),Number(p.get('month'))-1,Number(p.get('day'))))
}
export function lerCadastroMentoria(form:FormData){
 const v=z.object({nome:z.string().trim().min(2).max(120),modalidade:z.enum(modalidadesMentoria),inicio:z.string()})
  .safeParse({nome:form.get('nome'),modalidade:form.get('modalidade'),inicio:form.get('inicio')})
 if(!v.success)return null
 const inicio=dataMentoria(v.data.inicio)
 return inicio?{...v.data,inicio,fim:fimMentoria(inicio,v.data.modalidade)}:null
}

export const LIMITE_ANOTACOES_MENTORIA=500

export function lerAulaMentoria(form:FormData,hoje:Date=hojeMentoria()){
 const v=z.object({id:z.string().min(1).max(64),aulas:z.string().regex(/^\d{1,4}$/).transform(Number),data:z.string(),tema:z.string().trim().min(2).max(120),anotacoes:z.string().transform(v=>v.replace(/\r\n?/g,'\n').trim()).pipe(z.string().max(LIMITE_ANOTACOES_MENTORIA).refine(v=>!v.includes('\u0000'))).transform(v=>v||null)})
  .safeParse({id:form.get('id'),aulas:form.get('aulas'),data:form.get('data'),tema:form.get('tema'),anotacoes:form.get('anotacoes')??''})
 if(!v.success)return null
 const data=dataMentoria(v.data.data)
 return data&&data<=hoje?{...v.data,data}:null
}


export function lerVendaMentoria(form:FormData,chave:string,hoje:Date=hojeMentoria()){
 const alunoId=form.get('alunoId'),emissao=form.get('emissao'),valor=form.get('valor'),prazos=form.get('prazos')
 if(typeof alunoId!=='string'||!alunoId||alunoId.length>64||typeof emissao!=='string'||typeof valor!=='string'||typeof prazos!=='string')return null
 const dia=dataMentoria(emissao)
 if(!dia||dia>hoje)return null
 const campos=new FormData()
 for(const [nome,dado] of Object.entries({chave,tipo:'RECEBER',descricao:'Venda de mentoria',emissao,valor,prazos}))campos.set(nome,dado)
 try{return {alunoId,conta:lerConta(campos)}}catch{return null}
}
