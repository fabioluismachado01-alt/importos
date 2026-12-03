import Image from 'next/image'
import { BotaoLink } from '@/components/central/ui'

export default function NotFound(){
 return <section aria-labelledby="pagina-nao-encontrada" className="grid min-h-[60vh] flex-1 place-items-center bg-[#F6F3EC] px-4 py-10 sm:px-6">
  <div className="w-full max-w-lg overflow-hidden rounded-[14px] border border-[#E7E1D2] bg-white text-center">
   <div className="grid place-items-center bg-[#0B1F3A] px-8 py-7">
    <Image src="/brand/logo-horizontal-escuro.svg" alt="Central do Importador" width={204} height={50} className="h-auto max-w-full" />
   </div>
   <div className="px-5 py-8 sm:px-8">
    <p className="num text-xs font-bold tracking-widest text-[#7A5E0C]">404</p>
    <h1 id="pagina-nao-encontrada" className="mt-2 text-balance text-2xl font-bold text-[#0B1F3A] sm:text-[28px]">Página não encontrada</h1>
    <p className="mt-2 text-pretty text-sm text-[#5B6472]">O endereço pode ter mudado. Volte ao Comando para continuar.</p>
    <div className="mt-5 flex justify-center"><BotaoLink href="/comando" variante="primario">Voltar ao Comando</BotaoLink></div>
   </div>
  </div>
 </section>
}
