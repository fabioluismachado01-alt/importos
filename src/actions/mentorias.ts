'use server'
import { revalidatePath } from 'next/cache'
import { getAuthContext } from '@/lib/auth'
import { lerCadastroMentoria,lerAulaMentoria } from '@/lib/central/mentorias'
import { colunaAnotacoesMentoriaAusente,donoMentorias,mentoriasHabilitadas } from '@/lib/central/mentorias-server'
import { emCaixaSerial } from '@/lib/central/saldo-caixa-server'
type Estado={ok:boolean;mensagem:string}
const bloqueado={ok:false,mensagem:'Mentorias indisponível para este acesso.'}
export async function cadastrarMentoria(_estado:Estado,form:FormData):Promise<Estado>{
 const {workspaceId,user}=await getAuthContext()
 if(!mentoriasHabilitadas())return bloqueado
 const dados=form instanceof FormData?lerCadastroMentoria(form):null
 if(!dados)return {ok:false,mensagem:'Confira nome, modalidade e data de início.'}
 try{
  const ok=await emCaixaSerial(async tx=>{
   if(!await donoMentorias(tx,workspaceId,user.id))return false
   await tx.men_aluno.create({data:{...dados,workspace_id:workspaceId}})
   return true
  })
  if(!ok)return bloqueado
  revalidatePath('/mentorias')
  return {ok:true,mensagem:'Aluno cadastrado.'}
 }catch{return {ok:false,mensagem:'Não foi possível confirmar o cadastro. Confira a lista antes de tentar novamente.'}}
}

export async function registrarAulaMentoria(_estado:Estado,form:FormData):Promise<Estado>{
 const {workspaceId,user}=await getAuthContext()
 if(!mentoriasHabilitadas())return bloqueado
 const dados=form instanceof FormData?lerAulaMentoria(form):null
 if(!dados)return {ok:false,mensagem:'Confira a data, o tema e o limite de 500 caracteres das anotações.'}
 try{
  const r=await emCaixaSerial(async tx=>{
   if(!await donoMentorias(tx,workspaceId,user.id))return 'BLOQUEADO'
   const alvo=await tx.men_aluno.updateMany({
    where:{id:dados.id,workspace_id:workspaceId,modalidade:'MENTORIA',aulas:dados.aulas,inicio:{lte:dados.data}},
    data:{aulas:{increment:1}},
   })
   if(alvo.count!==1)return 'INVALIDO'
   await tx.men_aula.create({
    data:{aluno_id:dados.id,workspace_id:workspaceId,numero:dados.aulas+1,data:dados.data,tema:dados.tema,...(dados.anotacoes?{anotacoes:dados.anotacoes}:{})},
    select:{id:true},
   })
   return 'GRAVADO'
  })
  if(r==='BLOQUEADO')return bloqueado
  if(r==='INVALIDO')return {ok:false,mensagem:'Confira a data de início da mentoria e se o contador mudou antes de registrar.'}
  revalidatePath('/mentorias')
  return {ok:true,mensagem:'Aula registrada.'}
 }catch(erro){
  if(colunaAnotacoesMentoriaAusente(erro))return {ok:false,mensagem:'Registro indisponível nesta versão do banco. Nenhuma aula foi lançada.'}
  return {ok:false,mensagem:'Não foi possível confirmar a aula. Confira o histórico antes de tentar novamente.'}
 }
}
