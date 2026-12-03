import { describe,expect,it } from 'vitest'
import { lerCabecalhosPedidos,lerPedidosArquivo,modeloCsvPedidos } from '../src/lib/central/pedidos-arquivo'
import { conferirItensPedidoNota } from '../src/lib/central/pedidos-nota-conferencia'
import type { PreviaNfeEntrada } from '../src/lib/central/nfe-entrada'
const hoje='2026-12-03'
const cab=modeloCsvPedidos.split('\n')[0]
const l='SHOPEE;000123;01;00045;2;PROPRIO;ENVIADO;2026-01-15'
const csv=(...linhas:string[])=>[cab,...linhas].join('\n')
describe('Pedidos normalizados por CSV',()=>{
 it('preserva zeros à esquerda e aceita BOM/CRLF',()=>{
  const r=lerPedidosArquivo('\uFEFF'+modeloCsvPedidos.replaceAll('\n','\r\n'),hoje)
  expect(r).toEqual({pedidos:[{canal:'SHOPEE',pedido:'000123',data:'2026-01-15',status:'ENVIADO',logistica:'PROPRIO',itens:[{item:'01',sku:'00045',quantidade:2,linha:2}]}],quantidadeItens:1,quantidadeUnidades:2})
 })
 it('organiza por canal e pedido, preserva delimitador entre aspas e soma unidades',()=>{
  const r=lerPedidosArquivo(csv(l,l.replace(';01;00045;2;',';02;"A;B";3;'),l.replace('SHOPEE','MAGALU')),hoje)
  expect(r.pedidos.map(x=>[x.canal,x.itens.length])).toEqual([['SHOPEE',2],['MAGALU',1]])
  expect(r.pedidos[0].itens[1].sku).toBe('A;B')
  expect(r.quantidadeUnidades).toBe(7)
 })
 it('rejeita duplicatas e dados conflitantes',()=>{
  expect(()=>lerPedidosArquivo(csv(l,l.replace(';00045;2;',';00046;3;')),hoje)).toThrow(/repetidos na linha 3/)
  for(const nova of [l.replace('ENVIADO','PENDENTE'),l.replace('PROPRIO','FULL'),l.replace('2026-01-15','2026-01-16')]){
   expect(()=>lerPedidosArquivo(csv(l,nova.replace(';01;',';02;')),hoje)).toThrow(/conflitante/)
  }
 })
 it('rejeita formato desconhecido, datas inválidas ou futuras e aspas malformadas',()=>{
  expect(()=>lerPedidosArquivo('order,price\n1,2',hoje)).toThrow(/cabeçalho/)
  for(const d of ['2026-02-30','2027-01-01','15/01/2026'])expect(()=>lerPedidosArquivo(csv(l.replace('2026-01-15',d)),hoje)).toThrow(/linha 2/)
  expect(()=>lerPedidosArquivo(csv(l.replace(';00045;',';"sem fechar;')),hoje)).toThrow(/CSV inválido/)
  expect(()=>lerPedidosArquivo(csv(l.replace(';00045;',';"com\nquebra";')),hoje)).toThrow(/Confira/)
 })
 it('não associa números sem os zeros e não presume conversão de embalagem',()=>{
  const p=lerPedidosArquivo(csv(l),hoje).pedidos[0]
  const item={numero:1,pedidoInformado:p.pedido,codigo:'00045',quantidade:'2',unidade:'UN'}
  const n={ambiente:'1',diferencaProdutos:0,itens:[item]} as PreviaNfeEntrada
  expect(conferirItensPedidoNota(p,n)).toEqual([])
  expect(conferirItensPedidoNota({...p,pedido:'123',status:'CANCELADO'},n).join(' ')).toMatch(/número.*status/)
  expect(conferirItensPedidoNota(p,{...n,itens:[{...n.itens[0],unidade:'CX'}]}).join(' ')).toMatch(/conversão.*sem código/)
 })
})

describe('Mapeamento explícito do CSV',()=>{
 const texto='Referência,Código de estoque,Número,Identificador,Total,Entrega,Situação,Emissão\nignorar,00045,000123,01,2,PROPRIO,ENVIADO,2026-01-15'
 const colunas={pedido:2,item:3,sku:1,quantidade:4,logistica:5,status:6,data:7}
 const mapa={separador:',' as const,canalFixo:'SHOPEE' as const,colunas}
 it('preserva zeros e não infere os valores dos campos',()=>{
  expect(lerCabecalhosPedidos(texto,',')).toEqual(['Referência','Código de estoque','Número','Identificador','Total','Entrega','Situação','Emissão'])
  expect(lerPedidosArquivo(texto,hoje,mapa).pedidos[0]).toMatchObject({canal:'SHOPEE',pedido:'000123',itens:[{item:'01',sku:'00045',quantidade:2}]})
  expect(()=>lerPedidosArquivo(texto.replace('ENVIADO','Paid'),hoje,mapa)).toThrow(/linha 2/)
 })
 it('aceita canal em coluna com ponto e vírgula',()=>{
  const s=texto.replaceAll(',',';').replace('ignorar','MAGALU')
  expect(lerPedidosArquivo(s,hoje,{separador:';',colunas:{...colunas,canal:0}}).pedidos[0].canal).toBe('MAGALU')
 })
 it('rejeita mapeamento parcial e colunas compartilhadas ou ambíguas',()=>{
  expect(()=>lerPedidosArquivo(texto,hoje,{...mapa,colunas:{...colunas,data:undefined}})).toThrow(/coluna.*data/)
  expect(()=>lerPedidosArquivo(texto,hoje,{...mapa,colunas:{...colunas,sku:2}})).toThrow(/coluna diferente/)
  expect(()=>lerPedidosArquivo(texto,hoje,{...mapa,colunas:{...colunas,canal:0}})).toThrow(/não ambos/)
  expect(()=>lerCabecalhosPedidos(texto.replace('Código de estoque','Referência'),',')).toThrow(/repetidos/)
 })
})
