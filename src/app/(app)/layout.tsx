import { redirect } from 'next/navigation'
import { getAuthUser } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { AppSidebar, BarraInferior, SidebarProvider } from '@/components/layout/AppSidebar'
import { AppTopbar } from '@/components/layout/AppTopbar'
import { NavigationProgress } from '@/components/layout/NavigationProgress'
import { SessaoClienteProvider } from '@/components/layout/SessaoCliente'
import { MarcaBemVindo } from '@/components/layout/MarcaBemVindo'

/** Dono do workspace (vê Mentorias). Falha de leitura = não é dono. */
async function ehDono(userId: string): Promise<boolean> {
  try {
    const membro = await prisma.workspace_membro.findFirst({
      where: { user_id: userId },
      select: { role: true },
      orderBy: { created_at: 'asc' },
    })
    return membro?.role === 'OWNER'
  } catch {
    return false
  }
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getAuthUser()
  if (!user) redirect('/login')
  const dono = await ehDono(user.id)

  return (
    <SessaoClienteProvider nome={user.nome ?? ''}>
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
        <AppSidebar dono={dono} />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <AppTopbar user={user} />
          <main id="conteudo" tabIndex={-1} className="flex-1 overflow-y-auto p-3 outline-none md:p-6">
            {children}
          </main>
          <BarraInferior />
        </div>
      </div>
    </SidebarProvider>
    </SessaoClienteProvider>
  )
}
