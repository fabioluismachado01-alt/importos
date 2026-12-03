import { describe,expect,it } from 'vitest'
import { lerVendasEstoque } from '../src/lib/central/vendas-estoque'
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
