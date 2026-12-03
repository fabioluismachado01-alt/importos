type PendenciasNfe={gerais:readonly string[];estoque:readonly {pendencias:readonly string[]}[];pendenciasFinanceiro:readonly string[]}

const estoque=new Map([
 ['Informe o SKU interno.','Preencher o SKU interno.'],
 ['O SKU está repetido no catálogo.','Corrigir SKU duplicado no catálogo.'],
 ['O SKU não consta no catálogo ativo.','Conferir SKU no catálogo ativo.'],
 ['Informe entre 1 e 1.000.000 de unidades para o estoque.','Conferir a quantidade de estoque.'],
 ['Explique a conversão ou a diferença de quantidade.','Justificar conversão de unidades ou diferença de quantidade.'],
 ['Informe o custo por unidade de estoque, maior que zero, com até quatro casas decimais.','Informar custo unitário de estoque válido.'],
 ['Explique por que o item não entra no estoque.','Justificar por que a linha não entra no estoque.'],
])
const gerais=new Map([
 ['Use a área de devoluções para conferir esta NF-e.','Conferir na área de devoluções.'],
 ['O XML não indica uma saída do fornecedor.','Conferir o tipo de operação da nota.'],
 ['O total dos produtos da nota diverge da soma das linhas.','Conciliar os totais da nota com suas linhas.'],
 ['O CNPJ da empresa ainda precisa ser cadastrado.','Completar o cadastro da empresa.'],
 ['A nota não corresponde a uma compra de fornecedor para a empresa cadastrada.','Conferir emitente e destinatário com o cadastro.'],
])
const financeiro=new Map([
 ['O XML não declara parcelas. Confira as condições da compra; nenhuma data foi presumida.','Conferir as condições da compra: o XML não informa parcelas.'],
 ['Falta o valor líquido da fatura para conferir a soma das parcelas.','Conferir o total líquido da fatura.'],
 ['A soma das parcelas não confere com o valor líquido da fatura.','Conciliar a soma das parcelas com a fatura.'],
 ['O valor líquido da fatura difere do total da NF-e. Confira com o documento de cobrança.','Conciliar os totais da fatura e da nota com o documento de cobrança.'],
 ['O valor original menos o desconto não confere com o valor líquido da fatura.','Conferir o desconto aplicado na fatura.'],
 ['número não informado.','Conferir o identificador ausente de uma parcela.'],
 ['número repetido.','Corrigir identificador de parcela repetido.'],
 ['valor zerado.','Conferir parcela sem valor positivo.'],
 ['vencimento não informado.','Conferir parcela sem vencimento.'],
 ['vencimento anterior à emissão.','Conferir parcela com vencimento anterior à emissão.'],
 ['vencimento fora da ordem informada.','Conferir a ordem dos vencimentos.'],
])

export function montarChecklistEntradaNfe(resultado:PendenciasNfe):string {
 const linhas=['Checklist de pendências · NF-e de entrada nacional','Simulação local. Este checklist não autoriza lançamentos.','']
 function listar(titulo:string,passos:string[]){
  linhas.push(titulo,...(passos.length?[...new Set(passos)].map(p=>'- '+p):['- Nenhuma pendência sinalizada nesta seção.']),'')
 }
 listar('Documento',resultado.gerais.map(p=>gerais.get(p)??'Consultar as pendências do documento na tela.'))
 listar('Estoque',resultado.estoque.flatMap(({pendencias},i)=>pendencias.map(p=>'Linha '+(i+1)+' da simulação: '+(estoque.get(p)??'Consultar a pendência desta linha na tela.'))))
 const doc=new Set(resultado.gerais)
 listar('Contas a pagar',resultado.pendenciasFinanceiro.map(p=>doc.has(p)?'Resolver primeiro as pendências do documento.':financeiro.get(p.replace(/^Parcela \d{1,3}: /,''))??'Consultar a pendência de cobrança na tela.'))
 return linhas.join('\n')
}
