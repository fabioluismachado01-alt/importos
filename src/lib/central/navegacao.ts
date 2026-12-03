export type DestinoCentral = { href: string; label: string; aliases?: string }
export type AreaCentral = { id: string; label: string; destinos: readonly DestinoCentral[] }

export const AREAS_CENTRAL: readonly AreaCentral[] = [
  { id: 'comando', label: 'Comando', destinos: [{ href: '/dashboard', label: 'Painel', aliases: 'dashboard início' }] },
  { id: 'vendas', label: 'Vendas', destinos: [
    { href: '/vendas', label: 'Análise de vendas' },
    { href: '/vendas/ml', label: 'Mercado Livre', aliases: 'ml' },
    { href: '/vendas/amazon', label: 'Amazon' },
    { href: '/vendas/shopee', label: 'Shopee' },
    { href: '/vendas/tiktok', label: 'TikTok' },
    { href: '/vendas/magalu', label: 'Magalu' },
    { href: '/vendas/avulsas', label: 'Vendas avulsas', aliases: 'pdv balcão' },
    { href: '/marketplaces/pedidos', label: 'Pedidos' },
    { href: '/marketplaces/pedidos/arquivo', label: 'Prévia de pedidos por arquivo', aliases: 'CSV importar XML nota fiscal' },
    { href: '/marketplaces/repasses', label: 'Conferência de repasses', aliases: 'recebido previsto CSV taxas estorno' },
    { href: '/marketplaces/curva-abc', label: 'Curva ABC' },
    { href: '/ferramentas/precificacao', label: 'Calculadora de precificação' },
  ] },
  { id: 'financeiro', label: 'Financeiro', destinos: [
    { href: '/financeiro/projecao', label: 'Caixa de 30 dias', aliases: 'previsão projeção fluxo saldo vencimentos' },
    { href: '/financeiro/contas', label: 'Contas a pagar e receber', aliases: 'parcelas vencimentos' },
    { href: '/financeiro/bancos', label: 'Bancos e investimentos', aliases: 'Bradesco Inter caixa transferências saldo' },
    { href: '/financeiro/ofx', label: 'Extrato OFX', aliases: 'banco conciliação' },
    { href: '/financeiro/fechamento', label: 'Fechamento para a contabilidade', aliases: 'Excel Agilize mensal' },
    { href: '/faturamento', label: 'Visão anual', aliases: 'faturamento' },
    { href: '/faturamento/dre', label: 'DRE anual' },
    { href: '/faturamento/executivo', label: 'Painel executivo' },
    { href: '/faturamento/crescimento', label: 'Crescimento e meta' },
    { href: '/faturamento/relatorios', label: 'Relatórios' },
    { href: '/faturamento/importar', label: 'Importar planilha' },
    { href: '/config/despesas-fixas', label: 'Despesas fixas' },
    { href: '/config/socios', label: 'Retirada dos sócios' },
  ] },
  { id: 'importacao', label: 'Importação', destinos: [
    { href: '/central', label: 'Operações de importação' },
    { href: '/central/operacoes', label: 'Painel de importações', aliases: 'cockpit cargas checklist marcos prazos' },
    { href: '/ferramentas/landed-cost', label: 'Simulador de custos', aliases: 'landed cost' },
    { href: '/ferramentas/rateio', label: 'Rateio de lote' },
    { href: '/ferramentas/fretes', label: 'Histórico de fretes' },
    { href: '/ferramentas/documentacao', label: 'Documentação' },
  ] },
  { id: 'fiscal', label: 'Fiscal', destinos: [
    { href: '/fiscal/entrada', label: 'Prévia do XML de entrada', aliases: 'NF-e nacional nota fiscal fornecedor' },
    { href: '/fiscal/importacao', label: 'Rascunho de NF-e de importação', aliases: 'DUIMP declaração entrada' },
    { href: '/fiscal/devolucoes', label: 'Conferir devoluções', aliases: 'XML nota de origem retornos' },
    { href: '/fiscal/saidas', label: 'Conferir NF-e de saída', aliases: 'marketplaces pedidos notas' },
    { href: '/ferramentas/painel-tributario', label: 'Painel tributário' },
    { href: '/ferramentas/impostos', label: 'Simulador tributário' },
    { href: '/ferramentas/difal', label: 'DIFAL interestadual' },
    { href: '/config/tributario', label: 'Configuração tributária' },
  ] },
  { id: 'estoque', label: 'Estoque', destinos: [
    { href: '/estoque/movimentacoes', label: 'Movimentações e inventário', aliases: 'entrada saída estoque próprio peps' },
    { href: '/estoque/inventario', label: 'Conferência de inventário', aliases: 'contagem física SKU saldo CSV' },
    { href: '/estoque/vendas', label: 'Baixas de vendas por CSV', aliases: 'importar pedidos canais' },
    { href: '/estoque/mercado-livre', label: 'Baixas do Mercado Livre', aliases: 'pedidos sincronizados Full' },
    { href: '/produtos', label: 'Produtos e SKUs' },
    { href: '/marketplaces/estoque', label: 'Estoque dos canais' },
    { href: '/faturamento/cmv', label: 'CMV por lote', aliases: 'peps custo' },
    { href: '/ferramentas/recompra', label: 'Ponto de recompra' },
    { href: '/ferramentas/etiquetas', label: 'Etiquetas' },
  ] },
  { id: 'mentorias', label: 'Mentorias', destinos: [{ href: '/mentorias', label: 'Alunos e bolsistas', aliases: 'aulas vencimentos acesso' }] },
  { id: 'sistema', label: 'Sistema', destinos: [
    { href: '/config', label: 'Configurações gerais' },
    { href: '/config/canais', label: 'Canais de venda' },
    { href: '/marketplaces', label: 'Contas conectadas' },
  ] },
]

const destinos = AREAS_CENTRAL.flatMap(area => area.destinos.map(d => ({ ...d, area: area.label, areaId: area.id })))

export function destinoAtivo(pathname: string) {
  // In a nested route, prefer the most specific match over its parent.
  return destinos.filter(d => pathname === d.href || pathname.startsWith(d.href + '/'))
    .sort((a, b) => b.href.length - a.href.length)[0]
}

function normalizar(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

export function buscarDestinosCentral(termo: string) {
  const tokens = normalizar(termo).trim().split(/\s+/).filter(Boolean)
  return destinos.filter(d => {
    const chave = normalizar([d.label, d.area, d.aliases ?? '', d.href].join(' '))
    return tokens.every(t => chave.includes(t))
  })
}
