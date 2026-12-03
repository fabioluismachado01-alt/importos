'use server'

import { revalidatePath } from 'next/cache'
import { revalidarCentral } from '@/lib/revalidar-central'
import { getAuthContext } from '@/lib/auth'
import { orientarApelidosNaPrevia } from '@/lib/central/est-sku-alias-server'
import { alertaTabelaFinanceira, hojeBrasilia } from '@/lib/central/contas'
import { gravarPlanoVendas, planejarVendas } from '@/lib/central/vendas-estoque-server'
import { emCaixaSerial } from '@/lib/central/saldo-caixa-server'
import { lerVendasEstoque, mensagemBaixasGravadas, resumoPlanoVendas, type ResultadoVendasEstoque } from '@/lib/central/vendas-estoque'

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
    const plano=(await emCaixaSerial(tx=>planejarVendas(tx,workspaceId,vendas))).map(x=>x.linha)
    const linhas=await orientarApelidosNaPrevia(workspaceId,plano)
    const {confirmavel,mensagem}=resumoPlanoVendas(linhas)
    return {ok:true,linhas,csv:csv.replace(/\r\n?/g,'\n'),confirmavel,mensagem}
  } catch(e){return falha(e)}
}

export async function confirmarVendasEstoque(_:ResultadoVendasEstoque,form:FormData):Promise<ResultadoVendasEstoque> {
  const {workspaceId,user}=await getAuthContext()
  try {
    const csv=form.get('csv')
    if(typeof csv!=='string')throw new RangeError('Informe um CSV.')
    const hoje=hojeBrasilia()
    const vendas=lerVendasEstoque(csv,hoje)
    const {gravadas,bloqueadas}=await emCaixaSerial(async tx=>{
      const plano=await planejarVendas(tx,workspaceId,vendas)
      return gravarPlanoVendas(tx,workspaceId,user.id,plano)
    })
    revalidatePath('/estoque/movimentacoes')
    revalidarCentral()
    return {ok:true,mensagem:mensagemBaixasGravadas(gravadas,bloqueadas.length),linhas:bloqueadas}
  } catch(e){return falha(e)}
}
