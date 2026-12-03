// Integração · componentes do sistema visual da 1B usados pelas telas das fases 2-7.
// Sem 'use client': servem para páginas do servidor e para componentes do cliente.
// Regras (MARCA.md): marinho/ouro/cinza; cor só para positivo e negativo; cartões
// de 14 px; números em JetBrains Mono tabular, alinhados à direita nas tabelas.
import Link from 'next/link'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export const FOCO_CLARO = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1F3A]'
export const FOCO_ESCURO = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9A227]'

/** Cabeçalho claro dos módulos: área em ouro-texto, título e uma frase. */
export function CabecalhoTela({ area, titulo, descricao, acoes }: { area: string; titulo: string; descricao?: ReactNode; acoes?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0 max-w-3xl">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#7A5E0C]">{area}</p>
        <h1 className="mt-1 text-balance text-2xl font-bold tracking-tight text-[#0B1F3A] sm:text-[28px]">{titulo}</h1>
        {descricao && <p className="mt-1 text-pretty text-sm text-[#5B6472]">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </header>
  )
}

/** Painel marinho (cockpit): um por tela, com os números que importam. */
export function PainelCockpit({ rotulo, titulo, acoes, children, className, ...resto }: {
  rotulo?: ReactNode; titulo?: ReactNode; acoes?: ReactNode; children: ReactNode; className?: string
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <section {...resto} className={cn('cockpit p-4 sm:p-5', className)}>
      {(rotulo || titulo || acoes) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {rotulo && <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C9A227]">{rotulo}</p>}
            {titulo && <h2 className="mt-0.5 text-lg font-bold text-white">{titulo}</h2>}
          </div>
          {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

/** Grade de KPIs do cockpit: 2 colunas no celular, até 4 na tela grande. */
export function GradeKpi({ children, colunas = 4 }: { children: ReactNode; colunas?: 2 | 3 | 4 }) {
  return (
    <dl className={cn('grid grid-cols-2 gap-2.5 sm:gap-3',
      colunas === 3 && 'lg:grid-cols-3', colunas === 4 && 'lg:grid-cols-4')}>
      {children}
    </dl>
  )
}

export function KpiCockpit({ rotulo, valor, detalhe, destaque, tom = 'normal' }: {
  rotulo: ReactNode; valor: ReactNode; detalhe?: ReactNode; destaque?: boolean
  tom?: 'normal' | 'ouro' | 'positivo' | 'negativo'
}) {
  return (
    <div className="kpi-cockpit p-3.5 sm:p-4" data-destaque={destaque ? '' : undefined}>
      <dt className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#B9C6D8]">{rotulo}</dt>
      <dd className={cn('kpi-valor num mt-1.5',
        tom === 'ouro' && 'text-[#E0B93A]', tom === 'positivo' && 'text-[#7FD8A8]',
        tom === 'negativo' && 'text-[#FF9C8F]', tom === 'normal' && 'text-white')}>{valor}</dd>
      {detalhe && <dd className="mt-1 text-xs text-[#8FA0B8]">{detalhe}</dd>}
    </div>
  )
}

/** Cartão branco de 14 px. */
export function Cartao({ titulo, descricao, acoes, children, className, ...resto }: {
  titulo?: ReactNode; descricao?: ReactNode; acoes?: ReactNode; children?: ReactNode; className?: string
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <section {...resto} className={cn('min-w-0 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-5', className)}>
      {(titulo || acoes) && (
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            {titulo && <h2 className="text-base font-bold text-[#0B1F3A]">{titulo}</h2>}
            {descricao && <p className="mt-0.5 text-xs text-[#5B6472]">{descricao}</p>}
          </div>
          {acoes}
        </div>
      )}
      {children}
    </section>
  )
}

/**
 * Tabela padrão ERP: cabeçalho fixo marinho, zebra areia, totais no rodapé.
 * Coluna numérica: className="n" no <th> e no <td>.
 */
export function TabelaERP({ rotulo, children, alturaMax = '32rem', className }: {
  rotulo: string; children: ReactNode; alturaMax?: string; className?: string
}) {
  return (
    <div className={cn('tabela-erp-wrap', FOCO_CLARO, className)} style={{ maxHeight: alturaMax }} role="region" aria-label={rotulo} tabIndex={0}>
      <table className="tabela-erp">{children}</table>
    </div>
  )
}

const TONS = {
  positivo: 'bg-[#E7F4EC] text-[#1F7A4D]',
  atencao: 'bg-[#FFF2DC] text-[#9A5B00]',
  negativo: 'bg-[#FDECEA] text-[#B42318]',
  info: 'bg-[#E8EEF6] text-[#1D4E89]',
  neutro: 'bg-[#EFE9DA] text-[#3B4656]',
} as const
export type TomSelo = keyof typeof TONS

/** Selo de status (sempre com palavra, nunca só cor). */
export function Selo({ tom = 'neutro', children }: { tom?: TomSelo; children: ReactNode }) {
  return <span className={cn('inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold', TONS[tom])}>{children}</span>
}

/** Aviso em faixa (atenção, erro, informação). */
export function Aviso({ tom = 'atencao', children, className }: { tom?: Exclude<TomSelo, 'neutro'>; children: ReactNode; className?: string }) {
  const borda = { positivo: 'border-[#BFE3CD]', atencao: 'border-[#F2D7A6]', negativo: 'border-[#F4C7C1]', info: 'border-[#C9D6E8]' }[tom]
  return <p role="status" className={cn('rounded-[12px] border p-3 text-sm', TONS[tom], borda, className)}>{children}</p>
}

/** Link com cara de botão (44 px). */
export function BotaoLink({ href, children, variante = 'secundario', escuro }: { href: string; children: ReactNode; variante?: 'primario' | 'secundario'; escuro?: boolean }) {
  return (
    <Link href={href} className={cn(
      'inline-flex min-h-11 items-center gap-2 rounded-[10px] px-4 text-sm font-semibold transition-colors duration-150',
      escuro ? FOCO_ESCURO : FOCO_CLARO,
      variante === 'primario' && (escuro ? 'bg-[#C9A227] text-[#0B1F3A] hover:bg-[#E0B93A]' : 'bg-[#0B1F3A] text-white hover:bg-[#132B4D]'),
      variante === 'secundario' && (escuro ? 'border border-[#6B87AD] text-white hover:bg-[#132B4D]' : 'border border-[#8A8270] bg-white text-[#14202E] hover:bg-[#F6F3EC]'),
    )}>{children}</Link>
  )
}
