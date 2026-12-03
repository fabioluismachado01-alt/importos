import { SaxesParser } from 'saxes'

const NS='http://www.portalfiscal.inf.br/nfe'
const soDigitos=/^\d+$/
const blocoChave=/^\d{6}[A-Z0-9]{12}\d{25}$/

export function dvChaveNfe(base:string) {
  if(!blocoChave.test(base))throw new RangeError('Formato da chave de acesso inválido.')
  let soma=0
  for(let i=base.length-1,peso=2;i>=0;i--,peso=peso===9?2:peso+1)soma+=(base.charCodeAt(i)-48)*peso
  const dv=11-soma%11
  return dv>=10?0:dv
}

export function validarChaveNfe(chave:string){
  if(!/^\d{6}[A-Z0-9]{12}\d{26}$/.test(chave)||dvChaveNfe(chave.slice(0,-1))!==Number(chave.at(-1))){
    throw new RangeError('A chave de acesso não passou na validação do dígito verificador.')
  }
  return chave
}

export function centavosXml(v:string){
  const m=/^(\d{1,13})(?:\.(\d{1,2}))?$/.exec(v.trim())
  if(!m)throw new RangeError('Há um valor monetário inválido no XML.')
  const n=Number(m[1])*100+Number((m[2]??'').padEnd(2,'0'))
  if(!Number.isSafeInteger(n))throw new RangeError('Valor monetário fora do intervalo suportado.')
  return n
}

type NoXml = {
  localName:string; namespaceURI:string; children:NoXml[]; textContent:string
  getAttribute:(chave:string)=>string|null
}
export const LIMITE_PREVIA_NFE = 1_000_000
export const LIMITE_REGISTRO_NFE = 700_000
export const LIMITE_VINCULOS_NFE = 150_000

export function decodificarXmlNfe(bytes:ArrayBuffer):string {
  try { return new TextDecoder('utf-8',{fatal:true}).decode(bytes) }
  catch {
    const xml=new TextDecoder('windows-1252').decode(bytes)
    if(!/^\s*<\?xml[^?]{0,180}encoding\s*=\s*['"](?:ISO-8859-1|Windows-1252)['"]/i.test(xml)) {
      throw new RangeError('A codificação do arquivo não pôde ser lida. Exporte o XML original da NF-e.')
    }
    return xml
  }
}

function lerRaiz(xml:string):NoXml {
  const pilha:NoXml[]=[]
  let raiz:NoXml|undefined
  let nos=0
  const parser=new SaxesParser({xmlns:true})
  const invalido=()=>{throw new RangeError('XML inválido ou não reconhecido como NF-e.')}
  parser.on('error',invalido)
  parser.on('doctype',()=>{throw new RangeError('XML com declaração de entidades não é aceito.')})
  parser.on('opentag',tag=>{
    if(++nos>70_000||pilha.length>=64)throw new RangeError('Estrutura XML acima do limite suportado.')
    const no:NoXml={localName:tag.local,namespaceURI:tag.uri,children:[],textContent:'',
      getAttribute:chave=>{
        const a=tag.attributes[chave]
        return a&&!a.uri?a.value:null
      }}
    const pai=pilha.at(-1)
    if(pai)pai.children.push(no)
    else raiz=no
    pilha.push(no)
  })
  parser.on('closetag',()=>{pilha.pop()})
  const texto=(s:string)=>{const no=pilha.at(-1);if(no)no.textContent+=s}
  parser.on('text',texto)
  parser.on('cdata',texto)
  parser.write(xml).close()
  if(!raiz||raiz.namespaceURI!==NS)throw new RangeError('XML inválido ou não reconhecido como NF-e.')
  return raiz
}

function filho(e:NoXml,nome:string,obrig=true){
  const encontrados=Array.from(e.children).filter(c=>c.localName===nome&&c.namespaceURI===NS)
  if(encontrados.length>1||(!encontrados.length&&obrig))throw new RangeError('Estrutura XML inválida em '+nome+'.')
  return encontrados[0]??null
}
function campo(e:NoXml,k:string,obrig=true){
  const node=filho(e,k,obrig)
  if(!node)return ''
  const s=node.textContent?.trim()??''
  if(node.children.length||(!s&&obrig)||s.length>1000)throw new RangeError('Campo inválido: '+k+'.')
  return s
}
function numXml(e:NoXml,k:string,n:number){
  const v=campo(e,k)
  if(!soDigitos.test(v)||v.length>n)throw new RangeError('Campo numérico inválido: '+k+'.')
  return v.padStart(n,'0')
}
function obterData(v:string,label='emissão'){
  const m=/^(\d{4}-\d{2}-\d{2})(?:T\d{2}:\d{2}:\d{2}(?:[+-]\d{2}:\d{2}|Z))?$/.exec(v)
  if(!m)throw new RangeError('Data de '+label+' inválida.')
  const d=new Date(m[1]+'T00:00:00Z')
  if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==m[1]||(v.includes('T')&&!Number.isFinite(Date.parse(v)))){
    throw new RangeError('Data de '+label+' inválida.')
  }
  return m[1]
}
function doc(e:NoXml){
 const cnpj=campo(e,'CNPJ',false),cpf=campo(e,'CPF',false)
 if(cnpj&&cpf)throw new RangeError('O XML informa dois documentos para a mesma parte.')
 if(cnpj){if(!/^[A-Z0-9]{12}\d{2}$/.test(cnpj))throw new RangeError('CNPJ inválido no XML.');return cnpj}
 if(cpf&&/^\d{11}$/.test(cpf))return cpf
 throw new RangeError('Documento do emitente ou destinatário não encontrado ou inválido.')
}

export type CobrancaNfe={
 fatura:{numero:string;original:number|null;desconto:number|null;liquido:number|null}|null;
 parcelas:{numero:string;vencimento:string|null;centavos:number}[]
}
function dinheiroOpcional(e:NoXml,k:string){
 const v=campo(e,k,false)
 return v?centavosXml(v):null
}
function lerCobranca(inf:NoXml):CobrancaNfe|null {
 const cobr=filho(inf,'cobr',false)
 if(!cobr)return null
 const fat=filho(cobr,'fat',false)
 const det=cobr.children.filter(e=>e.localName==='dup'&&e.namespaceURI===NS)
 if(det.length>120)throw new RangeError('O XML excede 120 parcelas de cobrança.')
 return {
  fatura:fat?{numero:campo(fat,'nFat',false),original:dinheiroOpcional(fat,'vOrig'),desconto:dinheiroOpcional(fat,'vDesc'),liquido:dinheiroOpcional(fat,'vLiq')}:null,
  parcelas:det.map(d=>{
   const v=campo(d,'dVenc',false)
   if(v&&!/^\d{4}-\d{2}-\d{2}$/.test(v))throw new RangeError('Data de vencimento inválida.')
   return {numero:campo(d,'nDup',false),vencimento:v?obterData(v,'vencimento'):null,centavos:centavosXml(campo(d,'vDup'))}
  }),
 }
}

export type ItemNfeEntrada={
 numero:number; codigo:string; nome:string; ncm:string; cfop:string; unidade:string; quantidade:string; totalCentavos:number; somaNoTotal:boolean;
 pedidoInformado?:string; itemPedidoInformado?:string; unitarioDeclarado:string|null; acrescimos:{frete:number|null;seguro:number|null;desconto:number|null;outras:number|null}
}
export type PreviaNfeEntrada={
 chave:string; numero:string; serie:string; emissao:string; natureza:string; emitente:string; docEmitente:string;
 destinatario:string; docDestinatario:string; ambiente:string; direcaoEmitente:string;
 finalidade?:string; referenciasNfe?:string[]; protocolo:{status:string;numero:string;declaraAutorizacao:boolean}|null;
 itens:ItemNfeEntrada[]; totais:{produtos:number;nota:number;frete:number;seguro:number;desconto:number;outras:number;icms:number;ipi:number;pis:number;cofins:number};
 cobranca:CobrancaNfe|null; diferencaProdutos:number
}

export function lerPreviaNfe(xml:string):PreviaNfeEntrada {
  if(!xml.trim()||xml.length>LIMITE_PREVIA_NFE)throw new RangeError('Use um XML de até 1 MB.')
  if(/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(xml))throw new RangeError('XML com declaração de entidades não é aceito.')
  const root=lerRaiz(xml)
  const nfe=root.localName==='nfeProc'?filho(root,'NFe')!:root
  if(nfe.localName!=='NFe')throw new RangeError('Use um XML de NF-e, não arquivo de evento, lote ou resumo.')
  const inf=filho(nfe,'infNFe')!
  if(inf.getAttribute('versao')!=='4.00')throw new RangeError('Esta prévia aceita o leiaute NF-e 4.00.')
  const ide=filho(inf,'ide')!, emit=filho(inf,'emit')!, dest=filho(inf,'dest')!
  const finalidade=campo(ide,'finNFe',false)
  const referenciasNfe=finalidade==='4'?ide.children.filter(no=>no.localName==='NFref'&&no.namespaceURI===NS).flatMap(no=>{
    const ref=campo(no,'refNFe',false)
    return ref?[ref]:[]
  }):[]
  if(campo(ide,'mod')!=='55')throw new RangeError('A prévia aceita NF-e modelo 55, não NFC-e.')
  if(!['1','2'].includes(campo(ide,'idDest')))throw new RangeError('Esta tela de entrada aceita apenas NF-e de operação nacional.')
  const id=inf.getAttribute('Id')??''
  if(!id.startsWith('NFe'))throw new RangeError('O identificador da NF-e não foi encontrado.')
  const chave=validarChaveNfe(id.slice(3))
  const emissao=obterData(campo(ide,'dhEmi'))
  const docEmitente=doc(emit),docDestinatario=doc(dest)
  const serie=numXml(ide,'serie',3),numero=numXml(ide,'nNF',9)
  const aoMontar=[numXml(ide,'cUF',2),emissao.slice(2,4)+emissao.slice(5,7),docEmitente.padStart(14,'0'),'55',serie,numero,
    numXml(ide,'tpEmis',1),numXml(ide,'cNF',8),numXml(ide,'cDV',1)].join('')
  if(aoMontar!==chave)throw new RangeError('A chave de acesso não corresponde aos campos da NF-e.')
  const ambiente=campo(ide,'tpAmb'),direcaoEmitente=campo(ide,'tpNF')
  if(!['1','2'].includes(ambiente)||!['0','1'].includes(direcaoEmitente))throw new RangeError('Ambiente ou direção inválidos no XML.')
  const detalhes=Array.from(inf.children).filter(e=>e.localName==='det'&&e.namespaceURI===NS)
  if(!detalhes.length||detalhes.length>1000)throw new RangeError('A NF-e precisa conter de 1 a 1.000 itens para esta prévia.')
  const numeros=new Set<number>()
  const itens=detalhes.map((d):ItemNfeEntrada=>{
    const numero=Number(d.getAttribute('nItem'))
    if(!Number.isInteger(numero)||numero<1||numero>1000||numeros.has(numero))throw new RangeError('Numeração de itens inválida ou repetida.')
    numeros.add(numero)
    const p=filho(d,'prod')!, quantidade=campo(p,'qCom'), ncm=campo(p,'NCM'),cfop=campo(p,'CFOP'),soma=campo(p,'indTot')
    if(!/^\d{1,11}(?:\.\d{1,4})?$/.test(quantidade)||Number(quantidade)<=0||!/^\d{8}$|^00$/.test(ncm)||!/^\d{4}$/.test(cfop)||!['0','1'].includes(soma)){
      throw new RangeError('Quantidade, NCM, CFOP ou indicador de total inválido no item '+numero+'.')
    }
    const unitario=campo(p,'vUnCom',false)
    if(unitario&&!/^\d{1,15}(?:\.\d{1,10})?$/.test(unitario))throw new RangeError('Valor unitário comercial inválido no item '+numero+'.')
    const pedidoInformado=campo(p,'xPed',false), itemPedidoInformado=campo(p,'nItemPed',false)
    return {...(pedidoInformado?{pedidoInformado}:{}),...(itemPedidoInformado?{itemPedidoInformado}:{}),unitarioDeclarado:unitario||null,acrescimos:{
      frete:dinheiroOpcional(p,'vFrete'),seguro:dinheiroOpcional(p,'vSeg'),
      desconto:dinheiroOpcional(p,'vDesc'),outras:dinheiroOpcional(p,'vOutro')},
      numero,codigo:campo(p,'cProd'),nome:campo(p,'xProd'),ncm,cfop,unidade:campo(p,'uCom'),quantidade,totalCentavos:centavosXml(campo(p,'vProd')),somaNoTotal:soma==='1'}
  })
  const t=filho(filho(inf,'total')!,'ICMSTot')!
  const lerTotal=(k:string,obrig=false)=>{const v=campo(t,k,obrig);return v?centavosXml(v):0}
  const totais={produtos:lerTotal('vProd',true),nota:lerTotal('vNF',true),frete:lerTotal('vFrete'),seguro:lerTotal('vSeg'),
    desconto:lerTotal('vDesc'),outras:lerTotal('vOutro'),icms:lerTotal('vICMS'),ipi:lerTotal('vIPI'),pis:lerTotal('vPIS'),cofins:lerTotal('vCOFINS')}
  const produtos=itens.reduce((s,i)=>i.somaNoTotal?s+i.totalCentavos:s,0)
  if(!Number.isSafeInteger(produtos))throw new RangeError('Total de itens fora do intervalo suportado.')
  const prot=root.localName==='nfeProc'?filho(root,'protNFe',false):null
  let protocolo:PreviaNfeEntrada['protocolo']=null
  if(prot){
    const info=filho(prot,'infProt')!
    if(campo(info,'chNFe')!==chave||campo(info,'tpAmb')!==ambiente)throw new RangeError('O protocolo não corresponde à chave ou ao ambiente desta nota.')
    const status=campo(info,'cStat'),numero=campo(info,'nProt',false)
    protocolo={status,numero,declaraAutorizacao:['100','150'].includes(status)&&/^\d+$/.test(numero)}
  }
  return {chave,numero,serie,emissao,natureza:campo(ide,'natOp'),emitente:campo(emit,'xNome'),docEmitente,
    ...(finalidade?{finalidade}:{}),...(referenciasNfe.length?{referenciasNfe}:{}),destinatario:campo(dest,'xNome',false),docDestinatario,ambiente,direcaoEmitente,protocolo,itens,totais,cobranca:lerCobranca(inf),diferencaProdutos:produtos-totais.produtos}
}
