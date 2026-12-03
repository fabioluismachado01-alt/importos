import {describe,expect,it} from 'vitest'
import {classificarPedidoMl,periodoMlEstoque,type ItemMlEstoque} from '../src/lib/central/ml-estoque'
const base:ItemMlEstoque={ml_order_id:'P001',ml_item_id:'MLB1',sku:'ABC',quantidade:2,data_compra:new Date('2026-12-03T02:00Z'),status:'paid',logistica_tipo:'self_service',devolucao_status:null,claim_id:null,ml_tags:'paid, delivered'}

describe('Estoque · pedidos Mercado Livre',()=>{
 it('usa a data local do pedido e os mesmos identificadores usados no CSV',()=>{
  expect(classificarPedidoMl(base).venda).toMatchObject({canal:'MERCADO_LIVRE',pedido:'P001',item:'MLB1',data:'2026-12-02',sku:'ABC',quantidade:2,logistica:'PROPRIO'})
 })
 it('separa Full e deixa modalidade genérica, ausência de pagamento explícito ou ocorrência fora da baixa',()=>{
  expect(classificarPedidoMl({...base,logistica_tipo:'fulfillment'}).ignorada?.resultado).toBe('FULL')
  for(const x of [{logistica_tipo:'me2'},{ml_tags:null},{claim_id:'x'},{devolucao_status:'devolvido'},{status:'cancelled'},{sku:null}])
   expect(classificarPedidoMl({...base,...x}).venda).toBeUndefined()
 })
 it('limita datas futuras ou faixas superiores a 14 dias',()=>{
  expect(periodoMlEstoque('2026-12-01','2026-12-02','2026-12-02').de).toBe('2026-12-01')
  expect(()=>periodoMlEstoque('2026-11-18','2026-12-02','2026-12-02')).toThrow()
  expect(()=>periodoMlEstoque('2026-12-01','2026-12-03','2026-12-02')).toThrow()
 })
})
