import { describe,expect,it } from 'vitest'
import { ETAPAS_IMPORTACAO,lerOperacoesImportacao,resumoOperacao,salvarOperacaoImportacao } from '../src/lib/central/operacoes-importacao'

const id='534f147c-2887-4426-8ce8-8f6576ece119', outro='534f147c-2887-4426-8ce8-8f6576ece120'
const operacao={id,referencia:'Lote A',modalidade:'MARITIMA',feitas:[],marco:{titulo:'Chegada ao porto',data:'2026-12-10'}}

describe('Painel de importações por operação',()=>{
 it('mantém checklists separados e encontra a primeira etapa aberta',()=>{
  const a=salvarOperacaoImportacao([],operacao)
  const b=salvarOperacaoImportacao(a,{...operacao,id:outro,referencia:'Lote B'})
  const lista=salvarOperacaoImportacao(b,{...operacao,feitas:['planejamento','transito']})
  expect(lista.find(o=>o.id===outro)?.feitas).toEqual([])
  const o=lista.find(o=>o.id===id)!
  expect(resumoOperacao(o,'2026-12-09')).toMatchObject({proxima:{id:'documentos'},progresso:2,atrasada:false,hoje:false})
  expect(resumoOperacao(o,'2026-12-10').hoje).toBe(true)
  expect(resumoOperacao(o,'2026-12-11').atrasada).toBe(true)
  expect(lerOperacoesImportacao(JSON.stringify(lista))).toEqual(lista)
 })
 it('não conta marcos atrasados de carga concluída',()=>{
  const [o]=salvarOperacaoImportacao([],{...operacao,feitas:ETAPAS_IMPORTACAO.map(x=>x.id)})
  expect(resumoOperacao(o,'2026-12-31')).toMatchObject({concluida:true,atrasada:false,progresso:5})
 })
 it('rejeita data impossível, etapa repetida, referência duplicada e dados corrompidos',()=>{
  const [o]=salvarOperacaoImportacao([],operacao)
  expect(()=>salvarOperacaoImportacao([o],{...operacao,marco:{...operacao.marco,data:'2026-02-30'}})).toThrow(/Confira/)
  expect(()=>salvarOperacaoImportacao([o],{...operacao,feitas:['transito','transito']})).toThrow(/Confira/)
  expect(()=>salvarOperacaoImportacao([o],{...operacao,id:outro,referencia:' lote a '})).toThrow(/Já existe/)
  expect(()=>lerOperacoesImportacao(JSON.stringify([o,o]))).toThrow(/não alterou/)
  expect(()=>lerOperacoesImportacao('incompleto')).toThrow(/não alterou/)
 })
})
