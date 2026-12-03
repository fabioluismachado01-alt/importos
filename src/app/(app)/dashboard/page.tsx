import { Suspense } from 'react'
import { RadarEtapas } from '@/components/dashboard/RadarEtapas'
import { RadarMentorias } from '@/components/dashboard/RadarMentorias'
import Link from 'next/link'
import {
  Tag, Ship, Sigma, FileText,
  DollarSign, BarChart3, Package, ShoppingBag,
  TrendingUp, AlertCircle, CheckCircle2, Clock,
  ArrowRight,
} from 'lucide-react'
import { getFaturamentoAnual, getProvisionalMesAtual } from '@/actions/finance'
import { getAlertasCatalogo } from '@/actions/alertas-catalogo'
import { DashboardUsd } from '@/components/dashboard/DashboardUsd'
import { AlertasCatalogoBanner } from '@/components/dashboard/AlertasCatalogoBanner'
import { DasAlertaBanner, type DasAlerta } from '@/components/dashboard/DasAlertaBanner'
import { Valor, Numero, BarraPrivada } from '@/components/privacidade/Privacidade'
import { Dinheiro } from '@/components/central/Numeros'
import { AnimacaoBarras } from '@/components/central/AnimacaoBarras'

export const metadata = { title: 'Dashboard' }

function brl(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

const FERRAMENTAS = [
  { href: '/ferramentas/precificacao', label: 'Calculadora de Precificação', desc: 'Margens e ROAS nos 5 canais',         Icon: Tag,      accent: '#C9A227' },
  { href: '/ferramentas/landed-cost',  label: 'Simulador de Custos', desc: 'Custo de desembarque por modalidade', Icon: Ship,     accent: '#C9A227' },
  { href: '/ferramentas/rateio',       label: 'Rateio de Lote', desc: 'Custo real por unidade do lote',      Icon: Sigma,    accent: '#C9A227' },
  { href: '/ferramentas/documentacao', label: 'Documentação',   desc: 'PI, CI, PL e Shipping Mark',          Icon: FileText, accent: '#C9A227' },
]

export default async function DashboardPage() {
  const ano    = new Date().getFullYear()
  const mesAtual = new Date().getMonth() + 1  // 1-12
  const [meses, alertas] = await Promise.all([
    getFaturamentoAnual(ano),
    getAlertasCatalogo(),
  ])

  const mesData = meses.find(m => m.mes === mesAtual)
  const temPlanilha = (mesData?.receita_total ?? 0) > 0
  const provisional = !temPlanilha ? await getProvisionalMesAtual() : null
  const isProvisional = provisional !== null && !temPlanilha

  const receitaMes = temPlanilha ? (mesData?.receita_total ?? 0) : (provisional?.receita_total ?? 0)
  const lucroMes   = temPlanilha ? (mesData?.lucro_bruto   ?? 0) : (provisional?.lucro_bruto   ?? 0)
  const lucroLiq   = temPlanilha ? (mesData?.lucro_liquido ?? 0) : (provisional?.lucro_liquido  ?? 0)
  const dasMes     = temPlanilha ? (mesData?.das_valor_calc ?? 0) : (provisional?.das_valor_calc ?? 0)
  const cmvMes     = temPlanilha ? (mesData?.desp_custo_produtos ?? 0) : (provisional?.desp_custo_produtos ?? 0)
  const dasStatus  = mesData?.das_status ?? 'PENDENTE'

  // Acumulado do ano (inclui provisório do mês atual se aplicável)
  const receitaAno = meses.reduce((s, m) => s + m.receita_total, 0) + (isProvisional ? receitaMes : 0)
  const lucroAno   = meses.reduce((s, m) => s + m.lucro_bruto, 0)   + (isProvisional ? lucroMes  : 0)

  // Barra de progresso dos meses com lançamentos
  const mesesComDados = meses.filter(m => m.receita_total > 0)
  const maiorReceita  = Math.max(...meses.map(m => m.receita_total), isProvisional ? receitaMes : 0, 1)

  // Alerta de vencimento DAS: janelas de 5 dias (aviso) e 2 dias (urgente)
  const DAS_DIAS_AVISO = 5
  const DAS_DIAS_URGENTE = 2
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)

  // Encontra o mês mais antigo com DAS pendente e mês já fechado
  // Nota: das_valor_calc pode ser null em registros antigos — usa receita_total como fallback
  const mesesDASPendente = meses
    .filter(m => (m.fechado || m.mes < mesAtual) && (!m.das_status || m.das_status === 'PENDENTE') && Number(m.receita_total) > 0)
    .sort((a, b) => a.mes - b.mes)

  // Mostra o mais urgente (overdue primeiro, depois os mais próximos)
  let dasAlerta: DasAlerta | null = null
  for (const m of mesesDASPendente) {
    const mesVenc = m.mes === 12 ? 1 : m.mes + 1
    const anoVenc = m.mes === 12 ? m.ano + 1 : m.ano
    const dataVencimento = new Date(anoVenc, mesVenc - 1, 20)
    dataVencimento.setHours(0, 0, 0, 0)
    const diasRestantes = Math.ceil((dataVencimento.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24))
    const valorDas = Number(m.das_valor_calc ?? 0) > 0
      ? Number(m.das_valor_calc)
      : Number(m.receita_total) * Number(m.aliquota_simples > 1 ? m.aliquota_simples / 100 : m.aliquota_simples)
    dasAlerta = {
      mesFat: m.mes,
      anoFat: m.ano,
      valor: valorDas,
      diasRestantes,
      urgente: diasRestantes <= DAS_DIAS_URGENTE,
      vencido: diasRestantes < 0,
    }
    break  // mostra apenas o mais urgente (sort já colocou o mais antigo/urgente primeiro)
  }

  const dasConfig = {
    PENDENTE: { label: 'Pendente',  Icon: Clock,         selo: 'bg-[#FFF2DC] text-[#9A5B00]' },
    PAGO:     { label: 'Pago',      Icon: CheckCircle2,  selo: 'bg-[#E7F4EC] text-[#1F7A4D]' },
    VENCIDO:  { label: 'Vencido',   Icon: AlertCircle,   selo: 'bg-[#FDECEA] text-[#B42318]' },
  }
  const dasStyle = dasConfig[dasStatus as keyof typeof dasConfig] ?? dasConfig.PENDENTE
  const DasIcon  = dasStyle.Icon

  return (
    <div className="space-y-6 pb-10">

      {/* ── ALERTA DAS ── */}
      <DasAlertaBanner alerta={dasAlerta} />

      {/* ── ALERTAS DE CATÁLOGO ── */}
      <AlertasCatalogoBanner alertas={alertas} />
      {/* ── HERO: cabeçalho + KPIs do mês ── */}
      <section className="cockpit p-4 sm:p-5" aria-label="Comando do mês">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-[11px] font-bold text-ouro uppercase tracking-[0.14em]">
                {MESES[mesAtual - 1]} {ano} · Mês atual
              </p>
              {isProvisional && (
                <span className="text-[8px] font-black bg-white/10 text-slate-200 px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Provisório · API ML · <Numero>{provisional?.pedidos}</Numero> pedidos
                </span>
              )}
            </div>
            <h1 className="text-2xl font-black text-white tracking-tight mt-1">Comando</h1>
            <p className="text-xs text-slate-300 mt-0.5">Visão geral da operação — {ano}</p>
          </div>
          <DashboardUsd />
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 [&>*]:min-w-0">
          {/* Receita */}
          <div className="kpi-cockpit p-3 sm:p-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-7 h-7 rounded-lg bg-ouro/15 flex items-center justify-center" aria-hidden="true"><TrendingUp className="w-3.5 h-3.5 text-ouro" /></span>
              <p className="text-[11px] font-bold text-[#B9C6D8] uppercase tracking-[0.1em]">Receita bruta</p>
            </div>
            <p className="kpi-valor num font-black text-white"><Dinheiro valor={receitaMes} animar="comando:receita" /></p>
            <p className="text-xs text-[#8FA0B8] mt-0.5">{receitaMes === 0 ? 'Sem lançamentos ainda' : <><Dinheiro valor={receitaAno} compacto="sempre" /> no ano</>}</p>
          </div>

          {/* Lucro Bruto */}
          <div className="kpi-cockpit p-3 sm:p-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center" aria-hidden="true"><BarChart3 className="w-3.5 h-3.5 text-[#B9C6D8]" /></span>
              <p className="text-[11px] font-bold text-[#B9C6D8] uppercase tracking-[0.1em]">Lucro bruto</p>
            </div>
            <p className={`kpi-valor num font-black ${lucroMes >= 0 ? 'text-white' : 'text-red-400'}`}><Dinheiro valor={lucroMes} animar="comando:bruto" /></p>
            {receitaMes > 0 && <p className="text-xs text-[#8FA0B8] mt-0.5"><Numero>{((lucroMes / receitaMes) * 100).toFixed(1)}%</Numero> da receita</p>}
          </div>

          {/* Lucro Líquido */}
          <div className="kpi-cockpit p-3 sm:p-4" data-destaque="">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-7 h-7 rounded-lg bg-ouro/20 flex items-center justify-center" aria-hidden="true"><DollarSign className="w-3.5 h-3.5 text-ouro" /></span>
              <p className="text-[11px] font-bold text-[#B9C6D8] uppercase tracking-[0.1em]">Lucro líquido</p>
            </div>
            <p className={`kpi-valor num font-black ${lucroLiq >= 0 ? 'text-ouro' : 'text-red-400'}`}><Dinheiro valor={lucroLiq} animar="comando:liquido" /></p>
            {cmvMes > 0 && (() => {
              const roi = (lucroLiq / cmvMes) * 100
              return (
                <p className={`text-xs mt-0.5 font-semibold ${roi >= 0 ? 'text-[#7FD8A8]' : 'text-[#FF9C8F]'}`}>
                  ROI <Numero>{roi.toFixed(1)}%</Numero> sobre o CMV
                </p>
              )
            })()}
          </div>

          {/* DAS */}
          <div className="kpi-cockpit p-3 sm:p-4">
            <div className="flex items-center gap-2 mb-2">
              <span className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center" aria-hidden="true"><DasIcon className="w-3.5 h-3.5 text-[#B9C6D8]" /></span>
              <p className="text-[11px] font-bold text-[#B9C6D8] uppercase tracking-[0.1em]">DAS · Simples</p>
            </div>
            <p className="kpi-valor num font-black text-white"><Dinheiro valor={dasMes} animar="comando:das" /></p>
            <p className="mt-1"><span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${dasStyle.selo}`}>{dasStyle.label}</span></p>
          </div>
        </div>
      </section>

      {/* Integração 6: Radar de Mentorias e Caixa de 30 dias logo abaixo do painel de KPIs */}
      <Suspense fallback={null}><RadarMentorias /></Suspense>
      <Link href="/financeiro/projecao" className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[#E7E1D2] bg-white p-4 text-marinho transition-colors duration-150 hover:border-ouro focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1F3A] sm:p-5">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-[#7A5E0C]">Comando financeiro</p>
          <h2 className="font-bold">Caixa de 30 dias</h2>
          <p className="text-sm text-slate-700">Veja se os próximos recebimentos cobrem os vencimentos.</p>
        </div>
        <span className="flex items-center gap-1 text-sm font-bold">Ver projeção <ArrowRight size={16} aria-hidden /></span>
      </Link>

      <RadarEtapas />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── GRÁFICO ANUAL ── */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Receita Mensal {ano}</p>
              <p className="num mt-0.5 text-[clamp(1rem,0.8rem+1vw,1.125rem)] font-black text-slate-900"><Dinheiro valor={receitaAno} /> <span className="text-xs text-slate-400 font-bold">acumulado</span></p>
            </div>
            <Link href="/faturamento"
              className="flex items-center gap-1 text-[9px] font-black text-ouro-escuro hover:text-marinho uppercase tracking-wider transition-colors">
              Ver detalhes <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {mesesComDados.length === 0 && !isProvisional ? (
            <div className="flex items-center justify-center h-32 text-slate-300">
              <p className="text-sm font-bold">Nenhum lançamento registrado em {ano}</p>
            </div>
          ) : (
            <AnimacaoBarras idAnimacao="receita-mensal" className="flex items-end gap-2 h-36">
              {Array.from({ length: 12 }, (_, i) => {
                const m = meses.find(x => x.mes === i + 1)
                const isCurrent = i + 1 === mesAtual
                const receita   = (isCurrent && isProvisional) ? receitaMes : (m?.receita_total ?? 0)
                const barH      = receita > 0 ? Math.max((receita / maiorReceita) * 100, 6) : 0
                const isFuture  = i + 1 > mesAtual
                return (
                  <Link key={i} href={`/faturamento/${ano}/${i + 1}`}
                    className="flex-1 flex flex-col items-center gap-1.5 group cursor-pointer">
                    <div className="w-full flex flex-col items-center justify-end h-28">
                      {receita > 0 ? (
                        <BarraPrivada
                          eixo="y"
                          pct={barH}
                          className="ci-cresce-y w-full rounded-t-lg motion-safe:transition-[filter] motion-safe:duration-300 group-hover:brightness-110"
                          style={{
                            ['--i' as string]: i,
                            background: isCurrent
                              ? 'linear-gradient(180deg, #E0B93A 0%, #C9A227 100%)'
                              : 'linear-gradient(180deg, #1E3A64 0%, #0B1F3A 100%)',
                            boxShadow: isCurrent ? '0 -2px 10px rgba(201,162,39,0.45)' : 'none',
                          }}
                        />
                      ) : (
                        <div className={`w-full h-1 rounded-full ${isFuture ? 'bg-slate-100' : 'bg-slate-200'}`} />
                      )}
                    </div>
                    <span className={`text-[7px] font-black uppercase ${isCurrent ? 'text-ouro-escuro' : isFuture ? 'text-slate-300' : 'text-slate-500'}`}>
                      {MESES[i]}
                    </span>
                  </Link>
                )
              })}
            </AnimacaoBarras>
          )}

          <div className="flex items-center gap-4 mt-3 pt-3 border-t border-slate-100">
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-sm bg-ouro" />
              <span className="text-[8px] font-bold text-slate-500">Mês atual</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-sm bg-marinho" />
              <span className="text-[8px] font-bold text-slate-500">Meses anteriores</span>
            </div>
            <div className="ml-auto">
              <span className="text-[8px] font-black text-slate-400">Lucro Bruto Acumulado: </span>
              <span className={`text-[9px] font-black font-mono ${lucroAno >= 0 ? 'text-emerald-600' : 'text-red-600'}`}><Valor>{brl(lucroAno)}</Valor></span>
            </div>
          </div>
        </div>

        {/* ── ACESSO RÁPIDO ── */}
        <div className="space-y-3">
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Acesso Rápido</p>

          {[
            { href: '/marketplaces/pedidos', label: 'Vendas',           desc: 'ML, Shopee e demais canais',      Icon: ShoppingBag, color: 'bg-marinho' },
            { href: '/faturamento',          label: 'Faturamento',       desc: 'Receitas, DAS e despesas',        Icon: DollarSign,  color: 'bg-marinho' },
            { href: '/vendas',               label: 'Análise de Vendas', desc: 'Importar relatórios dos canais',  Icon: BarChart3,   color: 'bg-marinho' },
            { href: '/produtos',             label: 'Produtos / SKUs',   desc: 'Catálogo com custos e margens',   Icon: Package,     color: 'bg-marinho' },
          ].map(({ href, label, desc, Icon, color }) => (
            <Link key={href} href={href}
              className="flex items-center gap-3 bg-white rounded-xl border border-slate-200 shadow-sm px-4 py-3 hover:shadow-md hover:-translate-y-0.5 transition-all group">
              <div className={`w-8 h-8 ${color} rounded-lg flex items-center justify-center shrink-0`}>
                <Icon className="w-4 h-4 text-ouro" aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-black text-slate-800">{label}</p>
                <p className="text-[9px] text-slate-400 truncate">{desc}</p>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-600 transition-colors shrink-0" />
            </Link>
          ))}
        </div>
      </div>

      {/* ── FERRAMENTAS ── */}
      <div>
        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-3">Ferramentas do Importador</p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {FERRAMENTAS.map(({ href, label, desc, Icon, accent }) => (
            <Link key={href} href={href}
              className="group bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all overflow-hidden flex flex-col">
              <div className="h-1" style={{ backgroundColor: accent }} />
              <div className="p-4 flex-1 flex flex-col">
                <div className="w-8 h-8 rounded-xl flex items-center justify-center mb-3" style={{ backgroundColor: '#F7EFD6' }}>
                  <Icon className="w-4 h-4 text-[#0B1F3A]" aria-hidden="true" />
                </div>
                <p className="font-black text-slate-900 text-sm">{label}</p>
                <p className="text-[10px] text-slate-400 mt-0.5 flex-1 leading-relaxed">{desc}</p>
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
                  <span className="text-[8px] font-black text-slate-400 uppercase">Abrir</span>
                  <ArrowRight className="w-3 h-3 text-slate-300 group-hover:text-slate-600 transition-colors" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

    </div>
  )
}
