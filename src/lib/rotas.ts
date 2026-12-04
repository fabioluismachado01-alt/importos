// Fonte única da navegação da Central do Importador (ARQUITETURA.md, seção 3).
// Alimenta: o menu lateral (AppSidebar), a paleta Ctrl+K, os redirects 307 do
// next.config.ts e o teste tests/rotas.test.ts.
//
// Regras:
// - Este arquivo não importa nada (é lido pelo next.config.ts em tempo de build).
// - Os ícones são nomes; o menu traduz o nome para o componente do lucide.
// - Nenhuma tela antiga sai: toda URL antiga ou continua igual, ou redireciona (307)
//   para a URL nova, que reexporta a página antiga.

export type NomeIcone =
  | 'comando' | 'vendas' | 'financeiro' | 'importacao'
  | 'fiscal' | 'estoque' | 'mentorias' | 'sistema'

export interface ItemRota {
  /** URL nova (é o que o menu e a busca abrem). */
  href: string
  label: string
  /** Frase curta usada na paleta Ctrl+K. */
  descricao?: string
  /** Palavras extras para a busca (nomes antigos, siglas). */
  palavras?: string[]
  /** Aparece na busca mas não no menu lateral (telas internas de uma área). */
  soBusca?: boolean
}

export interface AreaRota {
  id: string
  label: string
  icone: NomeIcone
  /** Para onde vai o clique no nome da área (celular e busca). */
  href: string
  itens: ItemRota[]
  /** Área ainda sem telas: aparece no menu, desabilitada, com o motivo. */
  desabilitada?: string
  /** Só o OWNER do workspace vê (Mentorias). */
  soDono?: boolean
  /**
   * Variável de ambiente que liga a área (valor "1"). Sem ela, a área aparece
   * desabilitada com o texto de `semFlag`. Quem lê o ambiente é o servidor
   * ((app)/layout.tsx); este arquivo só descreve.
   */
  flag?: 'CENTRAL_MENTORIAS'
  semFlag?: string
}

/** O que o servidor sabe do usuário e do ambiente para montar o menu. */
export interface OpcoesMenu {
  dono?: boolean
  flags?: Partial<Record<NonNullable<AreaRota['flag']>, boolean>>
}

export const AREAS: AreaRota[] = [
  {
    id: 'comando', label: 'Comando', icone: 'comando', href: '/comando',
    itens: [
      { href: '/comando', label: 'Painel', descricao: 'Resumo do mês, DAS, dólar e atalhos', palavras: ['dashboard', 'início', 'home'] },
      { href: '/comando/executivo', label: 'Painel executivo', descricao: 'Indicadores e insights do ano', palavras: ['executivo'] },
      { href: '/comando/crescimento', label: 'Crescimento e meta', descricao: 'Evolução mês a mês e meta', palavras: ['meta', 'crescimento'] },
    ],
  },
  {
    id: 'vendas', label: 'Vendas', icone: 'vendas', href: '/vendas',
    itens: [
      { href: '/vendas/pedidos-ml', label: 'Pedidos Mercado Livre', descricao: 'Resultado real de cada venda pela API', palavras: ['pedidos', 'ml', 'mercado livre', 'vendas ml'] },
      { href: '/vendas', label: 'Análise de vendas', descricao: 'Relatórios por canal', palavras: ['relatórios', 'marketplace'] },
      { href: '/vendas/curva-abc', label: 'Curva ABC', descricao: 'Faturamento e lucro por anúncio', palavras: ['abc'] },
      { href: '/vendas/precificacao', label: 'Precificação', descricao: 'Margem e ROAS nos canais', palavras: ['calculadora', 'preço'] },
      { href: '/vendas/repasses', label: 'Conferência de repasses', descricao: 'Líquido previsto x recebido por pedido', palavras: ['repasse', 'recebido', 'taxas', 'estorno', 'csv'] },
      { href: '/vendas/pedidos-arquivo', label: 'Pedidos por arquivo', descricao: 'CSV de pedidos e XML de saída', palavras: ['csv', 'importar', 'xml', 'nota fiscal'] },
      { href: '/vendas/ml', label: 'Análise Mercado Livre', soBusca: true, palavras: ['relatório ml'] },
      { href: '/vendas/shopee', label: 'Análise Shopee', soBusca: true },
      { href: '/vendas/amazon', label: 'Análise Amazon', soBusca: true },
      { href: '/vendas/magalu', label: 'Análise Magalu', soBusca: true, palavras: ['magazine luiza'] },
      { href: '/vendas/tiktok', label: 'Análise TikTok Shop', soBusca: true },
      { href: '/vendas/avulsas', label: 'Vendas avulsas', soBusca: true },
    ],
  },
  {
    id: 'financeiro', label: 'Financeiro', icone: 'financeiro', href: '/financeiro',
    itens: [
      { href: '/financeiro/projecao', label: 'Caixa de 30 dias', descricao: 'Recebimentos x vencimentos por semana', palavras: ['projeção', 'previsão', 'fluxo de caixa', 'saldo'] },
      { href: '/financeiro/contas', label: 'Contas a pagar e receber', descricao: 'Parcelas, vencimentos e baixas', palavras: ['contas', 'parcelas', 'vencimentos', 'boleto'] },
      { href: '/financeiro/bancos', label: 'Bancos e investimentos', descricao: 'Saldos, transferências e rendimentos', palavras: ['bradesco', 'inter', 'caixa', 'transferência', 'saldo'] },
      { href: '/financeiro/ofx', label: 'Extrato OFX', descricao: 'Conciliação do extrato bancário', palavras: ['ofx', 'conciliação', 'extrato'] },
      { href: '/financeiro/fechamento', label: 'Fechamento mensal', descricao: 'Excel para a contabilidade', palavras: ['agilize', 'excel', 'contabilidade'] },
      { href: '/financeiro/resultado', label: 'Resultado anual', descricao: 'Faturamento e lucro mês a mês', palavras: ['faturamento', 'visão anual'] },
      { href: '/financeiro/dre', label: 'DRE anual', descricao: 'Demonstrativo de resultado', palavras: ['dre'] },
      { href: '/financeiro/importar-planilha', label: 'Importar planilha', descricao: 'Lançamentos a partir de planilha', palavras: ['importar'] },
      { href: '/financeiro/despesas-fixas', label: 'Despesas fixas', descricao: 'Aluguel, Pronampe, contador', palavras: ['pronampe', 'despesas'] },
      { href: '/financeiro/socios', label: 'Retirada dos sócios', descricao: 'Distribuição do lucro', palavras: ['sócios', 'pró-labore'] },
    ],
  },
  {
    id: 'importacao', label: 'Importação', icone: 'importacao', href: '/importacao',
    itens: [
      { href: '/importacao', label: 'Central de Importação', descricao: 'Câmbio e checklist da carga', palavras: ['central', 'câmbio', 'checklist'] },
      { href: '/importacao/operacoes', label: 'Painel de operações', descricao: 'Etapas e prazos de cada carga', palavras: ['cockpit', 'cargas', 'marcos', 'prazos'] },
      { href: '/importacao/custos', label: 'Simulador de custos', descricao: 'Custo de desembarque por modalidade', palavras: ['landed cost'] },
      { href: '/importacao/rateio', label: 'Rateio de lote', descricao: 'Custo real por unidade do lote', palavras: ['rateio', 'lote'] },
      { href: '/importacao/fretes', label: 'Histórico de fretes', descricao: 'Fretes de cada importação', palavras: ['frete'] },
      { href: '/importacao/documentos', label: 'Documentação', descricao: 'PI, CI, PL e Shipping Mark', palavras: ['invoice', 'packing list'] },
    ],
  },
  {
    id: 'fiscal', label: 'Fiscal', icone: 'fiscal', href: '/fiscal/painel',
    itens: [
      { href: '/fiscal/painel', label: 'Painel tributário', descricao: 'DAS e alíquota efetiva', palavras: ['das', 'simples'] },
      { href: '/fiscal/entrada', label: 'NF-e de entrada', descricao: 'Prévia e registro do XML do fornecedor', palavras: ['xml', 'nf-e', 'nota fiscal', 'fornecedor'] },
      { href: '/fiscal/saidas', label: 'NF-e de saída', descricao: 'Conferência das notas dos marketplaces', palavras: ['xml', 'saída', 'marketplaces'] },
      { href: '/fiscal/devolucoes', label: 'Devoluções', descricao: 'XML de devolução e nota de origem', palavras: ['devolução', 'retorno'] },
      { href: '/fiscal/importacao', label: 'NF-e de importação', descricao: 'Rascunho a partir da DUIMP', palavras: ['duimp', 'declaração'] },
      { href: '/fiscal/simulador', label: 'Simulador tributário', descricao: 'Simples, presumido e real', palavras: ['impostos'] },
      { href: '/fiscal/difal', label: 'DIFAL interestadual', descricao: 'Diferencial de alíquota por UF', palavras: ['difal', 'icms'] },
      { href: '/fiscal/configuracao', label: 'Configuração tributária', descricao: 'Regime, alíquotas e dados fiscais', palavras: ['configurações', 'tributário'] },
    ],
  },
  {
    id: 'estoque', label: 'Estoque', icone: 'estoque', href: '/estoque',
    itens: [
      { href: '/estoque/produtos', label: 'Produtos e SKUs', descricao: 'Catálogo, custos e aliases', palavras: ['produtos', 'sku', 'catálogo'] },
      { href: '/estoque/locais/saldos', label: 'Saldo físico por local', soBusca: true, descricao: 'Contagem inicial e transferências entre locais' },
      { href: '/estoque/locais', label: 'Locais de estoque', soBusca: true, descricao: 'Cadastro de estoque próprio, Full e outros locais' },
      { href: '/estoque/kits', label: 'Kits de produtos', soBusca: true, descricao: 'Composição de kits por SKU' },
      { href: '/estoque/apelidos', label: 'Apelidos de SKU por canal', soBusca: true, descricao: 'Correspondências para revisar o CSV de vendas' },
      { href: '/estoque/movimentacoes', label: 'Movimentações', descricao: 'Entradas, saídas e saldo por lote', palavras: ['entrada', 'saída', 'peps', 'saldo inicial'] },
      { href: '/estoque/inventario', label: 'Inventário', descricao: 'Contagem física x saldo', palavras: ['contagem', 'inventário', 'csv'] },
      { href: '/estoque/vendas', label: 'Baixas por CSV', descricao: 'Baixa de vendas dos canais por arquivo', palavras: ['baixa', 'csv', 'pedidos'] },
      { href: '/estoque/mercado-livre', label: 'Baixas do Mercado Livre', descricao: 'Pedidos sincronizados viram baixa', palavras: ['ml', 'full', 'baixa'] },
      { href: '/estoque/cmv-lotes', label: 'CMV por lote', descricao: 'Custo por lote (PEPS)', palavras: ['cmv', 'peps'] },
      { href: '/estoque/full-ml', label: 'Estoque Full ML', descricao: 'Estoque no Full do Mercado Livre', palavras: ['full'] },
      { href: '/estoque/recompra', label: 'Ponto de recompra', descricao: 'Quando pedir de novo', palavras: ['recompra'] },
      { href: '/estoque/etiquetas', label: 'Etiquetas', descricao: 'EAN e etiquetas de produto', palavras: ['ean', 'código de barras'] },
    ],
  },
  {
    id: 'mentorias', label: 'Mentorias', icone: 'mentorias', href: '/mentorias', soDono: true,
    flag: 'CENTRAL_MENTORIAS', semFlag: 'Em preparação',
    itens: [
      { href: '/mentorias', label: 'Alunos e bolsistas', descricao: 'Aulas, acesso ao grupo e vencimentos', palavras: ['mentoria', 'aluno', 'bolsista', 'aulas'] },
    ],
  },
  {
    id: 'sistema', label: 'Sistema', icone: 'sistema', href: '/sistema/integracoes',
    itens: [
      { href: '/sistema/integracoes', label: 'Integrações', descricao: 'Contas conectadas do Mercado Livre', palavras: ['marketplaces', 'contas conectadas'] },
      { href: '/sistema/canais', label: 'Canais de venda', descricao: 'Tarifas e faixas por canal', palavras: ['canais'] },
      { href: '/sistema/backup', label: 'Backup', descricao: 'Backup diário e tamanho do banco', palavras: ['backup'] },
    ],
  },
]

/**
 * URL antiga → URL nova (307). A ordem importa: a regra mais específica vem
 * primeiro (`/faturamento/:ano/:mes` antes de `/faturamento`). O `de` segue a
 * sintaxe de `redirects()` do next.config (path-to-regexp).
 */
export const REDIRECTS: { de: string; para: string }[] = [
  // Comando
  { de: '/dashboard', para: '/comando' },
  { de: '/faturamento/executivo', para: '/comando/executivo' },
  { de: '/faturamento/crescimento', para: '/comando/crescimento' },
  // Vendas
  { de: '/marketplaces/pedidos', para: '/vendas/pedidos-ml' },
  { de: '/marketplaces/curva-abc', para: '/vendas/curva-abc' },
  { de: '/ferramentas/precificacao', para: '/vendas/precificacao' },
  { de: '/marketplaces/repasses', para: '/vendas/repasses' },
  { de: '/marketplaces/pedidos/arquivo', para: '/vendas/pedidos-arquivo' },
  // Financeiro
  { de: '/faturamento/:ano(\\d{4})/:mes(\\d{1,2})', para: '/financeiro/resultado/:ano/:mes' },
  { de: '/faturamento/dre', para: '/financeiro/dre' },
  { de: '/faturamento/importar', para: '/financeiro/importar-planilha' },
  { de: '/config/despesas-fixas', para: '/financeiro/despesas-fixas' },
  { de: '/config/socios', para: '/financeiro/socios' },
  // Estoque (o CMV sai de /faturamento; vem antes da regra de /faturamento)
  { de: '/faturamento/cmv', para: '/estoque/cmv-lotes' },
  { de: '/faturamento', para: '/financeiro/resultado' },
  { de: '/produtos', para: '/estoque/produtos' },
  { de: '/marketplaces/estoque', para: '/estoque/full-ml' },
  { de: '/ferramentas/recompra', para: '/estoque/recompra' },
  { de: '/ferramentas/etiquetas', para: '/estoque/etiquetas' },
  // Importação
  { de: '/central/operacoes', para: '/importacao/operacoes' },
  { de: '/central', para: '/importacao' },
  { de: '/ferramentas/landed-cost', para: '/importacao/custos' },
  { de: '/ferramentas/rateio', para: '/importacao/rateio' },
  { de: '/ferramentas/fretes', para: '/importacao/fretes' },
  { de: '/ferramentas/documentacao', para: '/importacao/documentos' },
  // Fiscal
  { de: '/ferramentas/impostos', para: '/fiscal/simulador' },
  { de: '/ferramentas/painel-tributario', para: '/fiscal/painel' },
  { de: '/ferramentas/difal', para: '/fiscal/difal' },
  { de: '/config/tributario', para: '/fiscal/configuracao' },
  { de: '/config', para: '/fiscal/configuracao' },
  // Sistema
  { de: '/marketplaces', para: '/sistema/integracoes' },
  { de: '/config/canais', para: '/sistema/canais' },
]

/**
 * URL nova → arquivo da página antiga que ela reexporta (Fase 1: os arquivos
 * não mudam de lugar). Caminhos relativos a src/app.
 */
export const REEXPORTACOES: Record<string, string> = {
  '/comando': '(app)/dashboard/page',
  '/comando/executivo': '(app)/faturamento/executivo/page',
  '/comando/crescimento': '(app)/faturamento/crescimento/page',
  '/vendas/pedidos-ml': '(app)/marketplaces/pedidos/page',
  '/vendas/curva-abc': '(app)/marketplaces/curva-abc/page',
  '/vendas/precificacao': '(app)/ferramentas/precificacao/page',
  '/vendas/repasses': '(app)/marketplaces/repasses/page',
  '/vendas/pedidos-arquivo': '(app)/marketplaces/pedidos/arquivo/page',
  '/financeiro': '(app)/faturamento/page',
  '/financeiro/resultado': '(app)/faturamento/page',
  '/financeiro/resultado/[ano]/[mes]': '(app)/faturamento/[ano]/[mes]/page',
  '/financeiro/dre': '(app)/faturamento/dre/page',
  '/financeiro/importar-planilha': '(app)/faturamento/importar/page',
  '/financeiro/despesas-fixas': '(app)/config/despesas-fixas/page',
  '/financeiro/socios': '(app)/config/socios/page',
  '/importacao': '(app)/central/page',
  '/importacao/operacoes': '(app)/central/operacoes/page',
  '/importacao/custos': '(app)/ferramentas/landed-cost/page',
  '/importacao/rateio': '(app)/ferramentas/rateio/page',
  '/importacao/fretes': '(app)/ferramentas/fretes/page',
  '/importacao/documentos': '(app)/ferramentas/documentacao/page',
  '/fiscal/simulador': '(app)/ferramentas/impostos/page',
  '/fiscal/painel': '(app)/ferramentas/painel-tributario/page',
  '/fiscal/difal': '(app)/ferramentas/difal/page',
  '/fiscal/configuracao': '(app)/config/tributario/page',
  '/estoque': '(app)/produtos/page',
  '/estoque/produtos': '(app)/produtos/page',
  '/estoque/full-ml': '(app)/marketplaces/estoque/page',
  '/estoque/recompra': '(app)/ferramentas/recompra/page',
  '/estoque/etiquetas': '(app)/ferramentas/etiquetas/page',
  '/estoque/cmv-lotes': '(app)/faturamento/cmv/page',
  '/sistema/integracoes': '(app)/marketplaces/page',
  '/sistema/canais': '(app)/config/canais/page',
}

/** URLs que não mudam (seção 3.2): ficam onde estão. */
export const SEM_MUDANCA = ['/faturamento/relatorios']

/** Lista no formato de `redirects()` do next.config (sempre 307). */
export function redirectsNext() {
  return REDIRECTS.map((r) => ({ source: r.de, destination: r.para, permanent: false as const }))
}

export interface EntradaIndice {
  href: string
  label: string
  area: string
  descricao?: string
  termos: string
}

/** Tira acento e caixa para comparar ("Precificação" casa com "precificacao"). */
export function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

/**
 * Áreas como o usuário vê: sem as de dono para quem não é dono, e com
 * `desabilitada` preenchida quando a flag da área está desligada.
 */
export function areasVisiveis({ dono = true, flags = {} }: OpcoesMenu = {}): AreaRota[] {
  return AREAS
    .filter((a) => !a.soDono || dono)
    .map((a) => (a.flag && !flags[a.flag] ? { ...a, desabilitada: a.desabilitada ?? a.semFlag ?? 'Em preparação' } : a))
}

/** Índice estático da paleta Ctrl+K (telas). */
export function indiceRotas(opcoes: OpcoesMenu = {}): EntradaIndice[] {
  const out: EntradaIndice[] = []
  for (const a of areasVisiveis(opcoes)) {
    if (a.desabilitada) continue
    for (const it of a.itens) {
      out.push({
        href: it.href, label: it.label, area: a.label, descricao: it.descricao,
        termos: normalizar([it.label, a.label, it.descricao ?? '', ...(it.palavras ?? [])].join(' ')),
      })
    }
  }
  return out
}

/** Filtra o índice: todas as palavras digitadas precisam aparecer. Rótulo que começa com a busca vem antes. */
export function buscarRotas(consulta: string, indice: EntradaIndice[] = indiceRotas()): EntradaIndice[] {
  const q = normalizar(consulta)
  if (!q) return indice.filter((e) => !AREAS.some((a) => a.itens.some((i) => i.href === e.href && i.soBusca)))
  const partes = q.split(/\s+/)
  return indice
    .filter((e) => partes.every((p) => e.termos.includes(p)))
    .sort((x, y) => Number(normalizar(y.label).startsWith(q)) - Number(normalizar(x.label).startsWith(q)))
}

/** Área e item do caminho atual (o item de href mais longo que casa). */
export function localizar(pathname: string): { area?: AreaRota; item?: ItemRota } {
  let melhor: { area?: AreaRota; item?: ItemRota; tam: number } = { tam: -1 }
  for (const a of AREAS) {
    for (const it of a.itens) {
      const casa = pathname === it.href || pathname.startsWith(it.href + '/')
      if (casa && it.href.length > melhor.tam) melhor = { area: a, item: it, tam: it.href.length }
    }
    if (!melhor.area && (pathname === a.href || pathname.startsWith(a.href + '/')) && melhor.tam < 0) {
      melhor = { area: a, tam: 0 }
    }
  }
  return { area: melhor.area, item: melhor.item }
}
