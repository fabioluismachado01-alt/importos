import {describe,expect,it} from 'vitest'
import {compararInventario,INVENTARIO_CONTAGEM_EXEMPLO,INVENTARIO_SALDO_EXEMPLO,lerInventarioArquivo} from '../src/lib/central/inventario-arquivo'

describe('Conferência de inventário por SKU e local',()=>{
 it('distingue mesmo SKU por local, preserva zeros e não substitui linha ausente por zero',()=>{
  const r=compararInventario(lerInventarioArquivo(INVENTARIO_SALDO_EXEMPLO),lerInventarioArquivo('\uFEFF'+INVENTARIO_CONTAGEM_EXEMPLO.replaceAll('\n','\r\n')))
  expect(r.totais).toEqual({CONFERE:1,FALTA:1,SOBRA:0,SO_SALDO:1,SO_CONTAGEM:1})
  expect(r.linhas.find(l=>l.local==='PRÓPRIO'&&l.sku==='00045')).toMatchObject({esperado:12,contado:10,diferenca:-2,status:'FALTA'})
  expect(r.linhas.find(l=>l.sku==='00777')).toMatchObject({contado:0,esperado:null,diferenca:null,status:'SO_CONTAGEM'})
  expect(r.linhas.find(l=>l.sku==='00091')).toMatchObject({contado:null,esperado:3,diferenca:null,status:'SO_SALDO'})
 })
 it('compara 0 de verdade e calcula sobra somente onde há ambos os registros',()=>{
  const r=compararInventario(lerInventarioArquivo('local;sku;quantidade\nA;001;0'),lerInventarioArquivo('local;sku;quantidade\nA;001;1'))
  expect(r.linhas[0]).toMatchObject({diferenca:1,status:'SOBRA'})
 })
 it('rejeita campo inválido, duplicação, estrutura diferente e limites',()=>{
  for(const q of ['','-1','1,5','1e6','10000000']){
   expect(()=>lerInventarioArquivo('local;sku;quantidade\nA;0001;'+q)).toThrow(/linha 2/)
  }
  expect(()=>lerInventarioArquivo('local;sku;quantidade\nA;0001;3\nA;0001;4')).toThrow(/repetido.*3/)
  expect(()=>lerInventarioArquivo('local;sku;saldo\nA;0001;3')).toThrow(/cabeçalho/)
  expect(()=>lerInventarioArquivo('x'.repeat(100001))).toThrow(/100 KB/)
 })
})
