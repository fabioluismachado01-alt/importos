import { describe,expect,it } from 'vitest'
import { formatarValorSimulado,simularEntradaNfe } from '../src/lib/central/nfe-simulacao'
import { conferirCobrancaNfe,conferirItemNfe } from '../src/lib/central/nfe-conferencia'
import { dvChaveNfe,lerPreviaNfe } from '../src/lib/central/nfe-entrada'
import { conferirRegistroFiscal,lerVinculosFiscais,normalizarCnpjFiscal,podeRegistrarFiscal,vincularSkusFiscais } from '../src/lib/central/fiscal-registro'

const emissor='12345678000195'
const empresa='11222333000181'
const base='352612'+emissor+'55001000000123112345678'
const dv=dvChaveNfe(base)
const chave=base+dv
const xml=`<?xml version="1.0" encoding="UTF-8"?>
<nfeProc xmlns="http://www.portalfiscal.inf.br/nfe"><NFe><infNFe Id="NFe${chave}" versao="4.00"><ide>
<cUF>35</cUF><cNF>12345678</cNF><natOp>Venda</natOp><mod>55</mod><serie>1</serie><nNF>123</nNF>
<dhEmi>2026-12-02T10:00:00-03:00</dhEmi><tpNF>1</tpNF><idDest>1</idDest><tpEmis>1</tpEmis><cDV>${dv}</cDV><tpAmb>2</tpAmb>
</ide><emit><CNPJ>${emissor}</CNPJ><xNome>Fornecedor &amp; Exemplo</xNome></emit>
<dest><CNPJ>${empresa}</CNPJ><xNome>Empresa Fictícia</xNome></dest>
<det nItem="1"><prod><cProd>F-01</cProd><xProd>Produto</xProd><NCM>12345678</NCM><CFOP>5102</CFOP>
<uCom>UN</uCom><qCom>2.0</qCom><vProd>20.50</vProd><indTot>1</indTot></prod></det>
<total><ICMSTot><vProd>20.50</vProd><vNF>20.50</vNF></ICMSTot></total>
</infNFe></NFe><protNFe><infProt><chNFe>${chave}</chNFe><tpAmb>2</tpAmb><cStat>100</cStat><nProt>10001</nProt></infProt></protNFe></nfeProc>`

const ativo={id:'produto-local',sku_interno:'SKU-ABC',nome:'Produto local'}
describe('Registro interno fiscal',()=>{
  it('lê o XML de maneira idêntica no servidor e no cliente e confere destinatário',()=>{
    const nota=lerPreviaNfe(xml)
    expect(nota).toMatchObject({chave,emitente:'Fornecedor & Exemplo',docDestinatario:empresa,totais:{nota:2050},diferencaProdutos:0})
    expect(()=>conferirRegistroFiscal(nota,'11.222.333/0001-81')).not.toThrow()
    expect(normalizarCnpjFiscal('ab.12c.d34/ef56-01')).toBe('AB12CD34EF5601')
    expect(()=>conferirRegistroFiscal(nota,'11.222.333/0002-81')).toThrow(/não corresponde/)
    expect(()=>conferirRegistroFiscal(nota,null)).toThrow(/Cadastre/)
  })
  it('rejeita XML estruturalmente inválido ou com DTD, protocolo incompatível, totais divergentes e operação própria',()=>{
    expect(()=>lerPreviaNfe(xml.replace('</NFe>','</NF>'))).toThrow(/XML inválido/)
    expect(()=>lerPreviaNfe(xml.replace('<nfeProc','<!DOCTYPE nfeProc><nfeProc'))).toThrow(/entidades/)
    expect(()=>lerPreviaNfe(xml.replace('<xProd>Produto</xProd>','<xProd>&desconhecida;</xProd>'))).toThrow(/XML inválido/)
    expect(()=>lerPreviaNfe(xml.replace('<cProd>F-01</cProd>','<cProd>F-01</cProd><cProd>F-02</cProd>'))).toThrow(/cProd/)
    expect(()=>lerPreviaNfe(xml.replace('<chNFe>'+chave,'<chNFe>1'))).toThrow(/protocolo/)
    const nota=lerPreviaNfe(xml.replace('<ICMSTot><vProd>20.50','<ICMSTot><vProd>20.48'))
    expect(()=>conferirRegistroFiscal(nota,empresa)).toThrow(/diverge/)
    expect(()=>conferirRegistroFiscal(lerPreviaNfe(xml.replace('<tpNF>1','<tpNF>0')),empresa)).toThrow(/outro emitente/)
  })
  it('exige um SKU ativo e não ambíguo para cada item, sem aceitar IDs do cliente',()=>{
    const {itens}=lerPreviaNfe(xml)
    const entrada=lerVinculosFiscais('[[1," sku-abc "]]',itens)
    expect(vincularSkusFiscais(entrada,[ativo])).toEqual([{numero:1,produtoId:ativo.id,sku:ativo.sku_interno,nome:ativo.nome}])
    expect(()=>lerVinculosFiscais('[[2,"SKU-ABC"]]',itens)).toThrow(/SKU/)
    expect(()=>lerVinculosFiscais('[]',itens)).toThrow(/todos/)
    expect(()=>lerVinculosFiscais('[[1,"SKU-ABC"],[1,"SKU-ABC"]]',[...itens,{...itens[0],numero:2}])).toThrow(/SKU/)
    expect(()=>lerVinculosFiscais('[{"numero":1,"produtoId":"outro"}]',itens)).toThrow(/SKU/)
    expect(()=>vincularSkusFiscais(entrada,[])).toThrow(/produto ativo/)
    expect(()=>vincularSkusFiscais(entrada,[ativo,{...ativo,id:'duplicado',sku_interno:' sku-abc '}])).toThrow(/ambíguo/)
    expect([undefined,'MEMBRO','OWNER','ADMIN'].map(podeRegistrarFiscal)).toEqual([false,false,true,true])
  })
})

describe('Conferência de valores e cobrança',()=>{
 const fat='<fat><nFat>001</nFat><vOrig>21.50</vOrig><vDesc>1.00</vDesc><vLiq>20.50</vLiq></fat>'
 const duplicata=(n:string,d:string,v:string)=>'<dup><nDup>'+n+'</nDup>'+d+'<vDup>'+v+'</vDup></dup>'
 const venc=(d:string)=>'<dVenc>'+d+'</dVenc>'
 const comCobr=(dados:string)=>lerPreviaNfe(xml.replace('</infNFe>','<cobr>'+dados+'</cobr></infNFe>'))
 it('confere duplicatas em centavos exatos e não usa a data de pagamento como vencimento',()=>{
   const r=conferirCobrancaNfe(comCobr(fat+duplicata('001',venc('2026-12-05'),'10.20')+duplicata('002',venc('2027-01-05'),'10.30')))
   expect(r.total).toBe(BigInt(2050))
   expect(r.liquido).toBe(2050)
   expect(r.pendencias).toEqual([])
   const ausente=conferirCobrancaNfe(lerPreviaNfe(xml.replace('</infNFe>','<pag><detPag><tPag>01</tPag><vPag>20.50</vPag></detPag></pag></infNFe>')))
   expect(ausente.parcelas).toEqual([])
   expect(ausente.pendencias.join(' ')).toMatch(/nenhuma data foi presumida/)
 })
 it('separa divergência para a NF-e, erro de total das parcelas e prazo faltante',()=>{
   const dados=fat.replace('20.50','20.49')+duplicata('001',venc('2026-12-09'),'10.00')+duplicata('001',venc('2026-11-09'),'0.00')+duplicata('003','','10.00')
   const r=conferirCobrancaNfe(comCobr(dados))
   expect(r.pendencias.join(' ')).toMatch(/não confere.*difere.*original.*repetido.*zerado.*anterior.*ordem.*não informado/)
   expect(()=>comCobr(fat+duplicata('001',venc('2026-02-30'),'20.50'))).toThrow(/vencimento inválida/)
   expect(()=>comCobr(fat+duplicata('001',venc('2026-12-05'),'-1'))).toThrow(/monetário/)
 })
 it('compara unitários em centavos sem incorporar acréscimos nem converter embalagens',()=>{
   const comUnit=lerPreviaNfe(xml.replace('<qCom>2.0</qCom>','<qCom>2.0</qCom><vUnCom>10.25</vUnCom><vFrete>1.00</vFrete>')).itens[0]
   expect(comUnit.acrescimos).toEqual({frete:100,seguro:null,desconto:null,outras:null})
   expect(conferirItemNfe(comUnit)).toEqual({calculado:'10.2500',divergeUnitario:false,exigeConversao:false})
   expect(conferirItemNfe({...comUnit,quantidade:'0.1250',unidade:'CX'})).toEqual({calculado:'164.0000',divergeUnitario:true,exigeConversao:true})
   expect(conferirItemNfe({...comUnit,quantidade:'3',totalCentavos:100,unitarioDeclarado:'0.3333333333'})).toEqual({calculado:'0.3333',divergeUnitario:false,exigeConversao:false})
 })
})

describe('Simulação sem lançamento',()=>{
 const cobr='<cobr><fat><vLiq>20.50</vLiq></fat><dup><nDup>001</nDup><dVenc>2026-12-05</dVenc><vDup>20.50</vDup></dup></cobr>'
 const nota=lerPreviaNfe(xml.replace('</infNFe>',cobr+'</infNFe>').replace('<uCom>UN</uCom>','<uCom>CX</uCom>'))
 const d={sku:'sku-ABC',quantidade:'24',custo:'1,2345',naoEstocavel:false,motivo:'2 caixas de 12 unidades'}
 const ref={cnpj:empresa,produtos:[ativo]}
 it('mantém custo informado, unidades convertidas e parcelas em trilhas separadas',()=>{
  const r=simularEntradaNfe(nota,{1:d},ref)
  expect(r.estoqueCompleto).toBe(true)
  expect(r.unidades).toBe(24)
  expect(formatarValorSimulado(r.totalEstoque,4)).toBe('R$ 29,6280')
  expect(formatarValorSimulado(r.totalPagar!,2)).toBe('R$ 20,50')
  expect(r.parcelas).toEqual([{numero:'001',vencimento:'2026-12-05',centavos:2050}])
  expect(r.estoque[0].entrada?.motivo).toBe(d.motivo)
 })
 it('não presume quantidade, preço nem conversão; identifica SKU ausente ou duplicado',()=>{
  expect(simularEntradaNfe(nota,{}).estoque[0].pendencias).toHaveLength(3)
  const r=simularEntradaNfe(nota,{1:{...d,motivo:'',custo:'0,0000'}},{...ref,produtos:[ativo,{...ativo,sku_interno:' sku-abc '}]})
  expect(r.estoque[0].pendencias.join(' ')).toMatch(/repetido.*conversão.*maior que zero/)
  expect(r.estoque[0].entrada).toBeNull()
  expect(simularEntradaNfe(nota,{1:d},{...ref,produtos:[]}).estoque[0].pendencias.join(' ')).toMatch(/catálogo ativo/)
 })
 it('justifica item não estocável sem excluir sua participação no contas a pagar',()=>{
  const r=simularEntradaNfe(nota,{1:{...d,naoEstocavel:true,motivo:'Serviço sem saldo'}})
  expect(r.estoqueCompleto).toBe(true)
  expect(r.estoque[0].exclusao).toBe('Serviço sem saldo')
  expect(r.unidades).toBe(0)
  expect(r.totalPagar).toBe(BigInt(2050))
 })
 it('não propõe título se cobrar sem parcelas, vencimento, totais ou CNPJ compatível',()=>{
  for(const n of [lerPreviaNfe(xml),{...nota,diferencaProdutos:1},{...nota,cobranca:{...nota.cobranca!,parcelas:[{...nota.cobranca!.parcelas[0],vencimento:null}]}}]){
   const r=simularEntradaNfe(n,{1:d},ref)
   expect(r.parcelas).toEqual([])
   expect(r.totalPagar).toBeNull()
   expect(r.pendenciasFinanceiro.length).toBeGreaterThan(0)
  }
  const outro=simularEntradaNfe(nota,{1:d},{...ref,cnpj:emissor})
  expect(outro.estoqueCompleto).toBe(false)
  expect(outro.totalPagar).toBeNull()
 })
})
