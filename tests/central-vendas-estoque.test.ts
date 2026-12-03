import { describe,expect,it } from 'vitest'
import { lerVendasEstoque, mensagemBaixasGravadas, resumoPlanoVendas } from '../src/lib/central/vendas-estoque'
const cab='canal;pedido;item;sku;quantidade;logistica;status;data\n'
const row='MERCADO_LIVRE;P1;A;SKU;2;PROPRIO;PAGO;2026-12-02'
const ler=(s:string)=>lerVendasEstoque(cab+s,'2026-12-02')

describe('Central · vendas a baixar no estoque',()=>{
 it('aceita apenas itens elegíveis de estoque próprio',()=>{
  expect(ler(row)[0]).toMatchObject({quantidade:2,apta:true})
  expect(ler(row.replace('PROPRIO','FULL'))[0].apta).toBe(false)
  expect(ler(row.replace('PAGO','CANCELADO'))[0].apta).toBe(false)
 })
 it('recusa linha duplicada, logística desconhecida e datas inválidas',()=>{
  expect(()=>ler(row+'\n'+row)).toThrow(/repetidos/)
  expect(()=>ler(row.replace('PROPRIO','DESCONHECIDA'))).toThrow()
  expect(()=>ler(row.replace('2026-12-02','2026-12-03'))).toThrow()
  expect(()=>ler(row.replace('2026-12-02','2026-11-31'))).toThrow()
 })
})

describe('Central · linha bloqueada não trava o arquivo',()=>{
 it('confirma se houver ao menos uma apta e informa as bloqueadas',()=>{
  expect(resumoPlanoVendas([{resultado:'APTA'},{resultado:'BLOQUEADA'},{resultado:'FULL'}])).toMatchObject({aptas:1,bloqueadas:1,confirmavel:true,mensagem:expect.stringMatching(/1 baixa\(s\) apta\(s\); 1 linha\(s\) bloqueada/)})
  expect(resumoPlanoVendas([{resultado:'BLOQUEADA'}]).confirmavel).toBe(false)
  expect(mensagemBaixasGravadas(3,2)).toMatch(/3 itens baixados.*2 linha\(s\) bloqueada/)
  expect(mensagemBaixasGravadas(1,0)).toBe('1 item baixado no estoque próprio.')
 })
})
