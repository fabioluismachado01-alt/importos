'use client'

import { useActionState } from 'react'
import { usePrivacidade } from '@/components/privacidade/Privacidade'
import { ocultaNome } from '@/lib/privacidade'
import { criarContaContabil, salvarClassificacaoCaixa } from '@/actions/central-plano-contas'
import type { ResultadoConta } from '@/lib/central/contas'

const estadoInicial: ResultadoConta = { ok: false, mensagem: '' }
const campo = 'mt-1 block min-h-11 w-full rounded-[10px] border border-[#8A8270] bg-white px-2 text-sm'
const botao = 'min-h-11 self-end rounded-[10px] bg-[#0B1F3A] px-3 text-sm font-semibold text-white hover:bg-[#132B4D] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60'

function Retorno({ estado }: { estado: ResultadoConta }) {
  return <p aria-live="polite" className={'text-xs ' + (estado.ok ? 'text-[#1F7A4D]' : 'text-[#B42318]')}>{estado.mensagem}</p>
}

export function NovaContaContabil() {
  const [estado, acao, pendente] = useActionState(criarContaContabil, estadoInicial)
  return <form action={acao} className="space-y-2">
    <div className="grid gap-3 sm:grid-cols-[minmax(100px,1fr)_minmax(150px,2fr)_auto]">
      <label className="text-sm font-medium">Código contábil
        <input className={campo} name="codigo" required maxLength={32} placeholder="Conforme o plano oficial" />
      </label>
      <label className="text-sm font-medium">Nome da conta
        <input className={campo} name="nome" required minLength={2} maxLength={120} />
      </label>
      <button className={botao} disabled={pendente}>Cadastrar conta</button>
    </div>
    <Retorno estado={estado} />
  </form>
}

type Opcao = { id: string; codigo: string; nome: string }
export function ClassificarMovimento({ movimentoId, contas, debitoId, creditoId }: { movimentoId: string; contas: Opcao[]; debitoId?: string; creditoId?: string }) {
  const [estado, acao, pendente] = useActionState(salvarClassificacaoCaixa, estadoInicial)
  const oculto = ocultaNome(usePrivacidade().nivel)
  const chave = (debitoId ?? '') + ':' + (creditoId ?? '')
  return <form action={acao} className="space-y-2">
    <input type="hidden" name="movimentoId" value={movimentoId} />
    <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
      {([{ nome: 'debitoId', rotulo: 'Conta de débito', inicial: debitoId }, { nome: 'creditoId', rotulo: 'Conta de crédito', inicial: creditoId }]).map(({ nome, rotulo, inicial }) =>
        <label className="min-w-0 text-xs font-medium" key={nome}>{rotulo}
          <select className={campo} name={nome} defaultValue={inicial ?? ''} key={nome + chave} required>
            <option value="">Selecionar</option>
            {contas.map(c => <option key={c.id} value={c.id}>{c.codigo} · {oculto ? '•••' : c.nome}</option>)}
          </select>
        </label>
      )}
      <button className={botao} disabled={pendente || contas.length < 2}>Salvar classificação</button>
    </div>
    <Retorno estado={estado} />
  </form>
}
