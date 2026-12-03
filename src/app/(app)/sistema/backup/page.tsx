import { getAuthContext } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

// /sistema/backup (novo na Fase 1, ARQUITETURA.md 3.2): tamanho do banco e como
// funciona o backup diário. Só leitura. A data do último backup fica no GitHub
// Actions (artefato cifrado); o app ainda não lê essa informação.
export const metadata = { title: 'Backup' }
export const dynamic = 'force-dynamic'

const LIMITE_GRATUITO_BYTES = 500 * 1024 * 1024 // plano gratuito do Supabase: 500 MB

async function tamanhoDoBanco(): Promise<number | null> {
  try {
    const [linha] = await prisma.$queryRaw<{ bytes: bigint }[]>`SELECT pg_database_size(current_database())::bigint AS bytes`
    return linha ? Number(linha.bytes) : null
  } catch {
    return null
  }
}

const mb = (b: number) =>
  new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(b / 1024 / 1024) + ' MB'

export default async function BackupPage() {
  await getAuthContext()
  const bytes = await tamanhoDoBanco()
  const pct = bytes != null ? Math.min(100, (bytes / LIMITE_GRATUITO_BYTES) * 100) : null

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7A5E0C]">Sistema</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#14202E]">Backup e banco de dados</h1>
      </div>

      <section aria-labelledby="tam" className="rounded-[14px] border border-[#E7E1D2] bg-white p-5">
        <h2 id="tam" className="text-sm font-semibold text-[#5B6472]">Tamanho do banco</h2>
        {bytes != null && pct != null ? (
          <>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#14202E]">{mb(bytes)}</p>
            <div
              className="mt-3 h-2 overflow-hidden rounded-full bg-[#EFE9DA]"
              role="meter"
              aria-label="Uso do limite do plano gratuito"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(pct)}
            >
              <div className="h-2 rounded-full bg-[#0B1F3A]" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-sm text-[#5B6472]">
              {new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(pct)}% dos 500 MB do plano gratuito do Supabase.
            </p>
          </>
        ) : (
          <p className="mt-2 text-sm text-[#5B6472]">Não deu para ler o tamanho do banco agora. Abra a tela de novo em alguns minutos.</p>
        )}
      </section>

      <section aria-labelledby="bkp" className="rounded-[14px] border border-[#E7E1D2] bg-white p-5">
        <h2 id="bkp" className="text-sm font-semibold text-[#5B6472]">Backup diário</h2>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-[#14202E]">
          <li>Roda todo dia às 03:17 (Brasília) no GitHub Actions, com o arquivo cifrado.</li>
          <li>Cada cópia fica guardada por 30 dias nos artefatos do repositório.</li>
          <li>A data e o tamanho do último backup ainda não aparecem aqui: confira na aba Actions do GitHub.</li>
        </ul>
      </section>
    </div>
  )
}
