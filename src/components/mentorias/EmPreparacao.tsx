import { GraduationCap } from 'lucide-react'
import { BotaoLink, CabecalhoTela, Cartao } from '@/components/central/ui'

/** /mentorias com CENTRAL_MENTORIAS desligada: nenhuma consulta a dado pessoal. */
export function EmPreparacao() {
  return (
    <div className="space-y-5 pb-6">
      <CabecalhoTela area="Mentorias" titulo="Mentorias e bolsistas" />
      <Cartao className="mx-auto max-w-2xl text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-[#F7EFD6] text-[#7A5E0C]" aria-hidden="true"><GraduationCap size={24} /></span>
        <h2 className="mt-3 text-lg font-bold text-[#0B1F3A]">Em preparação</h2>
        <p className="mx-auto mt-1 max-w-md text-pretty text-sm text-[#5B6472]">
          O módulo de alunos, aulas e acesso ao grupo ainda não foi ligado neste ambiente. Nenhum dado pessoal foi carregado.
        </p>
        <div className="mt-4 flex justify-center"><BotaoLink href="/comando">Voltar ao Comando</BotaoLink></div>
      </Cartao>
    </div>
  )
}
