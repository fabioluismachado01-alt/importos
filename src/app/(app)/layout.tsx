import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { PrivacidadeProvider, BotaoPrivacidade } from '@/components/privacidade/Privacidade'
import { COOKIE_PRIVACIDADE, lerNivel } from '@/lib/privacidade'
import { getAuthUser } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { AppSidebar, BarraInferior, SidebarProvider } from '@/components/layout/AppSidebar'
import { AppTopbar } from '@/components/layout/AppTopbar'
import { AppStatusBar, type EstadoInicialML } from '@/components/layout/AppStatusBar'
import { NavigationProgress } from '@/components/layout/NavigationProgress'
import { SessaoClienteProvider } from '@/components/layout/SessaoCliente'
import { MarcaBemVindo } from '@/components/layout/MarcaBemVindo'
import { PaletaProvider, BotaoBusca } from '@/components/busca/PaletaBusca'
import { buscarNaCentral } from '@/actions/busca'

/** Dono do workspace (vê Mentorias). Falha de leitura = não é dono. */
async function dadosDoMembro(userId: string): Promise<{ dono:boolean; workspaceId?:string }> {
  try {
    const membro = await prisma.workspace_membro.findFirst({
      where: { user_id: userId },
      select: { role: true, workspace_id: true },
      orderBy: { created_at: 'asc' },
    })
    return { dono:membro?.role==='OWNER', workspaceId:membro?.workspace_id }
  } catch {
    return { dono:false }
  }
}

async function estadoInicialMl(workspaceId?:string): Promise<EstadoInicialML> {
  if (!workspaceId) return { tipo:'indisponivel' }
  try {
    const conexao=await prisma.ml_conexao.findFirst({
      where:{workspace_id:workspaceId,ativo:true},
      orderBy:{last_synced_at:{sort:'desc',nulls:'last'}},
      select:{last_synced_at:true},
    })
    if (!conexao) return { tipo:'desconectado' }
    return conexao.last_synced_at ? { tipo:'registrado', instante:conexao.last_synced_at.toISOString() } : { tipo:'semRegistro' }
  } catch { return { tipo:'indisponivel' } }
}
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getAuthUser()
  if (!user) redirect('/login')
  const { dono, workspaceId } = await dadosDoMembro(user.id)
  const ml = await estadoInicialMl(workspaceId)
  // V-15: o servidor já renderiza no nível de privacidade escolhido
  // Mentorias só liga com CENTRAL_MENTORIAS=1 (mesma regra de src/lib/central/mentorias-server.ts)
  const flags = { CENTRAL_MENTORIAS: process.env.CENTRAL_MENTORIAS === '1' }
  const nivelPrivacidade = lerNivel((await cookies()).get(COOKIE_PRIVACIDADE)?.value)

  return (
    <SessaoClienteProvider nome={user.nome ?? ''}>
    <PrivacidadeProvider nivelInicial={nivelPrivacidade}>
    <PaletaProvider buscaExtra={buscarNaCentral} opcoes={{ dono, flags }}>
    <SidebarProvider>
      <NavigationProgress />
      <MarcaBemVindo />
      <a
        href="#conteudo"
        className="sr-only z-[100] rounded-[10px] bg-[#0B1F3A] px-4 py-3 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Pular para o conteúdo
      </a>
      <div className="flex h-dvh overflow-hidden bg-[#F6F3EC]">
        <AppSidebar dono={dono} flags={flags} />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <AppTopbar user={user} acoes={<><BotaoBusca /><BotaoPrivacidade /></>} />
          <AppStatusBar ml={ml} />
          <main id="conteudo" tabIndex={-1} className="flex-1 overflow-y-auto p-3 outline-none md:p-6">
            {children}
          </main>
          <BarraInferior />
        </div>
      </div>
    </SidebarProvider>
    </PaletaProvider>
    </PrivacidadeProvider>
    </SessaoClienteProvider>
  )
}
