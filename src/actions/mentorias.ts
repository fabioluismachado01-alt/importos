'use server'
import { randomUUID } from 'node:crypto'
import { dateSql } from '@/lib/central/contas'
import { revalidatePath } from 'next/cache'
import { revalidarCentral } from '@/lib/revalidar-central'
import { getAuthContext } from '@/lib/auth'
import { lerCadastroMentoria,lerAulaMentoria,lerVendaMentoria,proximaAula,LIMITE_AULAS_MENTORIA } from '@/lib/central/mentorias'
import { colunaAnotacoesMentoriaAusente,donoMentorias,mentoriasHabilitadas,recebiveisMentoriaHabilitados,tabelaVendaMentoriaAusente } from '@/lib/central/mentorias-server'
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
  revalidarCentral()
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
   const aluno=await tx.men_aluno.findFirst({
    where:{id:dados.id,workspace_id:workspaceId,inicio:{lte:dados.data}},
    select:{modalidade:true,_count:{select:{historico:true}}},
   })
   if(!aluno)return 'INVALIDO'
   const proxima=proximaAula(aluno.modalidade,aluno._count.historico,dados.aulas)
   if(!proxima.ok)return proxima.motivo==='LIMITE'?'LIMITE':'INVALIDO'
   await tx.men_aula.create({
    data:{aluno_id:dados.id,workspace_id:workspaceId,numero:proxima.numero,data:dados.data,tema:dados.tema,...(dados.anotacoes?{anotacoes:dados.anotacoes}:{})},
    select:{id:true},
   })
   return 'GRAVADO'
  })
  if(r==='BLOQUEADO')return bloqueado
  if(r==='LIMITE')return {ok:false,mensagem:'A mentoria já tem as '+LIMITE_AULAS_MENTORIA+' aulas registradas. Nenhuma aula foi lançada.'}
  if(r==='INVALIDO')return {ok:false,mensagem:'Confira a data de início do aluno e se o contador mudou antes de registrar.'}
  revalidatePath('/mentorias')
  revalidarCentral()
  return {ok:true,mensagem:'Aula registrada.'}
 }catch(erro){
  if(colunaAnotacoesMentoriaAusente(erro))return {ok:false,mensagem:'Registro indisponível nesta versão do banco. Nenhuma aula foi lançada.'}
  return {ok:false,mensagem:'Não foi possível confirmar a aula. Confira o histórico antes de tentar novamente.'}
 }
}

export async function vincularVendaMentoria(_estado:Estado,form:FormData):Promise<Estado>{
 const {workspaceId,user}=await getAuthContext()
 if(!recebiveisMentoriaHabilitados())return bloqueado
 const dados=form instanceof FormData?lerVendaMentoria(form,randomUUID()):null
 if(!dados)return {ok:false,mensagem:'Confira a data da venda, o valor e os prazos.'}
 try{
  const r=await emCaixaSerial(async tx=>{
   if(!await donoMentorias(tx,workspaceId,user.id))return 'BLOQUEADO'
   const aluno=await tx.men_aluno.findFirst({where:{id:dados.alunoId,workspace_id:workspaceId,modalidade:'MENTORIA'},select:{id:true}})
   if(!aluno)return 'INVALIDO'
   const ja=await tx.men_venda.findUnique({where:{aluno_id_workspace_id:{aluno_id:aluno.id,workspace_id:workspaceId}},select:{aluno_id:true}})
   if(ja)return 'EXISTENTE'
   const {conta}=dados
   const recebivel=await tx.fin_conta.create({
    data:{workspace_id:workspaceId,chave:conta.chave,tipo:'RECEBER',descricao:'Venda de mentoria',emissao:dateSql(conta.emissao)},select:{id:true},
   })
   await tx.fin_parcela.createMany({data:conta.parcelas.map(p=>({conta_id:recebivel.id,workspace_id:workspaceId,numero:p.numero,vencimento:dateSql(p.vencimento),valor_centavos:BigInt(p.valorCentavos)}))})
   await tx.men_venda.create({data:{workspace_id:workspaceId,aluno_id:aluno.id,conta_id:recebivel.id},select:{aluno_id:true}})
   return 'GRAVADO'
  })
  if(r==='BLOQUEADO')return bloqueado
  if(r==='INVALIDO')return {ok:false,mensagem:'Venda disponível apenas para alunos de mentoria deste espaço.'}
  revalidatePath('/mentorias');revalidatePath('/financeiro/contas');revalidatePath('/financeiro/projecao')
  revalidarCentral()
  return {ok:true,mensagem:r==='EXISTENTE'?'A venda já está vinculada. Nenhum título foi duplicado.':'Venda lançada no contas a receber. Nenhum movimento bancário foi criado.'}
 }catch(erro){
  if(tabelaVendaMentoriaAusente(erro))return {ok:false,mensagem:'Vínculo indisponível nesta versão do banco. Nenhum título foi lançado.'}
  return {ok:false,mensagem:'Não foi possível confirmar o vínculo. Confira a ficha do aluno antes de tentar novamente.'}
 }
}
