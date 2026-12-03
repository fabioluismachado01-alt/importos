import { describe,expect,it } from 'vitest'
import { lerPedidosArquivo,modeloCsvPedidos } from '../src/lib/central/pedidos-arquivo'
import { lerRepassesArquivo,MODELO_REPASSES } from '../src/lib/central/repasses-arquivo'
import { cruzarPedidosRepasses } from '../src/lib/central/pedidos-repasses-cruzamento'

const pedidoExtra='SHOPEE;000999;01;00045;2;PROPRIO;CANCELADO;2026-01-15'
const pedidos=lerPedidosArquivo(modeloCsvPedidos+pedidoExtra,'2026-12-03').pedidos
const repasses=lerRepassesArquivo(MODELO_REPASSES).pedidos

describe('Cruzamento de pedidos e repasses',()=>{
 it('separa correspondências e ausências em cada arquivo',()=>{
  const r=cruzarPedidosRepasses(pedidos,repasses)
  expect(r.ambas).toHaveLength(1)
  expect(r.ambas[0]).toMatchObject({pedido:{canal:'SHOPEE',pedido:'000123'},repasse:{status:'CONFERE'}})
  expect(r.soPedidos).toMatchObject([{pedido:'000999',status:'CANCELADO'}])
  expect(r.soRepasses.map(x=>x.pedido)).toEqual(['000124','000125'])
 })
 it('não confunde números de canais distintos ou números sem os zeros',()=>{
  for(const p of [{...pedidos[0],canal:'MAGALU' as const},{...pedidos[0],pedido:'123'}]){
   expect(cruzarPedidosRepasses([p],repasses)).toMatchObject({ambas:[],soPedidos:[p],soRepasses:repasses})
  }
 })
 it('preserva pendente ou divergente sem inferir pagamento pela presença de linha',()=>{
  const p={...pedidos[0],canal:'MAGALU' as const,pedido:'000125'}
  expect(cruzarPedidosRepasses([p],repasses).ambas[0].repasse).toMatchObject({status:'PENDENTE',recebido:null})
 })
})
