'use server'

import { revalidatePath } from 'next/cache'
import { getAuthContext } from '@/lib/auth'
import { alertaTabelaFinanceira, hojeBrasilia } from '@/lib/central/contas'
import { gravarPlanoVendas, planejarVendas } from '@/lib/central/vendas-estoque-server'
import { emCaixaSerial } from '@/lib/central/saldo-caixa-server'
import { lerVendasEstoque, type ResultadoVendasEstoque } from '@/lib/central/vendas-estoque'

function falha(e: unknown): ResultadoVendasEstoque {
  if(e instanceof RangeError)return {ok:false,mensagem:e.message}
  if(alertaTabelaFinanceira(e))return {ok:false,mensagem:'O estoque ainda não está habilitado neste ambiente.'}
  return {ok:false,mensagem:'Não foi possível validar ou gravar. Confira o histórico antes de repetir.'}
}

export async function preverVendasEstoque(_: ResultadoVendasEstoque,form:FormData):Promise<ResultadoVendasEstoque> {
  const {workspaceId}=await getAuthContext()
  try {
    const csv=form.get('csv')
    if(typeof csv!=='string')throw new RangeError('Informe um CSV.')
    const vendas=lerVendasEstoque(csv,hojeBrasilia())
    const linhas=(await emCaixaSerial(tx=>planejarVendas(tx,workspaceId,vendas))).map(x=>x.linha)
    const confirmavel=linhas.some(v=>v.resultado==='APTA')&&!linhas.some(v=>v.resultado==='BLOQUEADA')
    return {ok:true,linhas,csv:csv.replace(/\r\n?/g,'\n'),confirmavel,mensagem:confirmavel?'Prévia pronta. Nada foi gravado.':'Nenhuma baixa pode ser confirmada com esta prévia.'}
  } catch(e){return falha(e)}
}

export async function confirmarVendasEstoque(_:ResultadoVendasEstoque,form:FormData):Promise<ResultadoVendasEstoque> {
  const {workspaceId,user}=await getAuthContext()
  try {
    const csv=form.get('csv')
    if(typeof csv!=='string')throw new RangeError('Informe um CSV.')
    const hoje=hojeBrasilia()
    const vendas=lerVendasEstoque(csv,hoje)
    const quantidade=await emCaixaSerial(async tx=>{
      const plano=await planejarVendas(tx,workspaceId,vendas)
      return gravarPlanoVendas(tx,workspaceId,user.id,hoje,plano)
    })
    revalidatePath('/estoque/movimentacoes')
    return {ok:true,mensagem:quantidade===0?'Nenhuma nova baixa: os itens já foram registrados ou ignorados.':quantidade+' item(ns) baixado(s) no estoque próprio.'}
  } catch(e){return falha(e)}
}
