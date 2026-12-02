import { redirect } from 'next/navigation'
import type { Metadata, Viewport } from 'next'
import { getAuthUser } from '@/lib/auth'
import { AppSidebar, SidebarProvider } from '@/components/layout/AppSidebar'
import { AppTopbar } from '@/components/layout/AppTopbar'
import { NavigationProgress } from '@/components/layout/NavigationProgress'
import { ConteudoPrivado } from '@/components/layout/PrivacidadeCentral'

export const metadata: Metadata = {
  title: { default: 'Central do Importador', template: '%s | Central do Importador' },
  icons: { icon: '/brand/favicon.svg', apple: '/brand/apple-touch-icon.png' },
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'Central do Importador' },
}

export const viewport: Viewport = { themeColor: '#0B1F3A' }

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getAuthUser()
  if (!user) redirect('/login')

  return (
    <SidebarProvider>
      <NavigationProgress />
      <div className="central-shell flex h-dvh overflow-hidden bg-[#F6F3EC]">
        <AppSidebar />
        <div className="flex flex-col flex-1 overflow-hidden min-w-0">
          <AppTopbar user={user} />
          <main className="flex-1 overflow-y-auto p-3 md:p-6">
            <ConteudoPrivado>{children}</ConteudoPrivado>
          </main>
        </div>
      </div>
    </SidebarProvider>
  )
}
