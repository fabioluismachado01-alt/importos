import {describe,expect,it} from 'vitest'
import {novoItemDuimp,novoRascunhoDuimp,revisarRascunhoDuimp} from '../src/lib/central/duimp-rascunho'
import {dvChaveNfe,lerPreviaNfe} from '../src/lib/central/nfe-entrada'
import {conferirDevolucaoNfe,lerDevolucaoNfe} from '../src/lib/central/nfe-devolucao'
import {conferirPedidoNfe,lerNfeSaidaXml} from '../src/lib/central/nfe-saida'
import {conferirRegistroFiscal} from '../src/lib/central/fiscal-registro'
const fornecedor='12345678000195',cliente='11222333000181'
const chave=(emissor:string,num:number)=>{
 const base='352612'+emissor+'55001'+String(num).padStart(9,'0')+'112345678'
 return base+dvChaveNfe(base)
}
function fixture({emissor=fornecedor,dest=cliente,num=1,refs=[],finalidade='1',ambiente='2',quantidades=['2.5'],direcao='1',pedido=''}:{emissor?:string;dest?:string;num?:number;refs?:string[];finalidade?:string;ambiente?:string;quantidades?:string[];direcao?:string;pedido?:string}={}){
 const key=chave(emissor,num)
 return `<NFe xmlns="http://www.portalfiscal.inf.br/nfe"><infNFe versao="4.00" Id="NFe${key}"><ide><cUF>35</cUF><cNF>12345678</cNF><natOp>Teste</natOp><mod>55</mod><serie>1</serie><nNF>${num}</nNF><dhEmi>2026-12-02T10:00:00-03:00</dhEmi><tpNF>${direcao}</tpNF><idDest>1</idDest><tpEmis>1</tpEmis><cDV>${key.at(-1)}</cDV><tpAmb>${ambiente}</tpAmb><finNFe>${finalidade}</finNFe>${refs.map(r=>`<NFref><refNFe>${r}</refNFe></NFref>`).join('')}</ide><emit><CNPJ>${emissor}</CNPJ><xNome>Emitente fictício</xNome></emit><dest><CNPJ>${dest}</CNPJ><xNome>Destinatário fictício</xNome></dest>${quantidades.map((q,i)=>`<det nItem="${i+1}"><prod><cProd>SKU</cProd><xProd>Item fictício</xProd><NCM>12345678</NCM><CFOP>5202</CFOP><uCom>UN</uCom><qCom>${q}</qCom><vProd>1</vProd><indTot>1</indTot>${pedido?`<xPed>${pedido}</xPed><nItemPed>1</nItemPed>`:''}</prod></det>`).join('')}<total><ICMSTot><vProd>${quantidades.length}</vProd><vNF>${quantidades.length}</vNF></ICMSTot></total></infNFe></NFe>`
}
describe('Fiscal: importação, devoluções e saídas',()=>{
 const item={...novoItemDuimp(),item:'01',descricao:'Produto fictício',ncm:'12345678',quantidade:'2,5',unidade:'CX',valor:'100,01'}
 const base={...novoRascunhoDuimp(),numero:'26BR00000000001',dataRegistro:'2026-12-01',dataDesembaraco:'2026-12-02',ufDesembaraco:'SP',localDesembaraco:'Local fictício',via:'1',itens:[item]}
 const retorna={finalidade:'4',emissor:cliente,dest:fornecedor,num:2,refs:[chave(fornecedor,1)]}
 const original=lerPreviaNfe(fixture())
 it('soma valores comerciais sem inferir tributos',()=>{
  expect(revisarRascunhoDuimp({...base,numero:'26br0000000000-1',itens:[item,{...item,item:'02',valor:'0,29'}]})).toEqual({numero:'26BR00000000001',pendencias:[],somaInformada:'100,30'})
 })
 it('não transforma ausente em zero nem aceita datas impossíveis ou inversas',()=>{
  expect(revisarRascunhoDuimp(novoRascunhoDuimp()).somaInformada).toBeNull()
  expect(revisarRascunhoDuimp({...base,dataDesembaraco:'2026-11-30',itens:[item,{...item,item:'1',valor:'1,001'}]}).pendencias.join(' ')).toMatch(/anterior.*repetido.*valor total/i)
  expect(revisarRascunhoDuimp({...base,dataDesembaraco:'2026-02-30'}).pendencias).toContain('Informe a data de desembaraço.')
 })
 it('separa compra, devolução e saída sem enfraquecer o leitor de prévia',()=>{
  expect(original.finalidade).toBe('1')
  expect(()=>lerDevolucaoNfe(fixture())).toThrow(/finalidade de devolução/)
  expect(()=>lerNfeSaidaXml(fixture(retorna))).toThrow(/finalidade normal/)
  expect(()=>conferirRegistroFiscal(lerDevolucaoNfe(fixture(retorna)),fornecedor)).toThrow(/devoluções/)
 })
 it('confere referência, fluxo e quantidade fracionária sem arredondar',()=>{
  const retorno=lerDevolucaoNfe(fixture({...retorna,quantidades:['1.2501','1.2499']}))
  expect(conferirDevolucaoNfe(retorno,original)).toEqual({alertas:[],referencias:[original.chave],chaveConfere:true})
  expect(conferirDevolucaoNfe(lerDevolucaoNfe(fixture({...retorna,quantidades:['1.2501','1.2500']})),original).alertas.join(' ')).toMatch(/supera/)
 })
 it('não compara quantidade com uma única origem quando há várias e alerta referências incorretas',()=>{
  const retorno=lerDevolucaoNfe(fixture({...retorna,refs:[original.chave,chave(fornecedor,10)],quantidades:['3.01']}))
  const alertas=conferirDevolucaoNfe(retorno,original).alertas.join(' ')
  expect(alertas).toMatch(/mais de uma/);expect(alertas).not.toMatch(/supera/)
  expect(conferirDevolucaoNfe(lerDevolucaoNfe(fixture({...retorna,refs:['123',chave(cliente,2)]})),original).alertas.join(' ')).toMatch(/inválida.*própria.*não consta/)
 })
 it('compara número e valor bruto mas não confunde repasse líquido ou falta de referência',()=>{
  const entrada={cnpj:'12.345.678/0001-95',pedido:'P-0001',total:'1,00'}
  const saida=lerNfeSaidaXml(fixture({ambiente:'1',pedido:'P-0001'}))
  expect(conferirPedidoNfe(saida,entrada)).toEqual({pendencias:[],declarados:['P-0001']})
  expect(conferirPedidoNfe(saida,{...entrada,total:'0,82',pedido:'0001',cnpj:cliente}).pendencias.join(' ')).toMatch(/CNPJ emitente.*pedido informado.*repasse/)
  expect(conferirPedidoNfe(original,entrada).pendencias.join(' ')).toMatch(/conferência manual.*homologação/)
 })
})
