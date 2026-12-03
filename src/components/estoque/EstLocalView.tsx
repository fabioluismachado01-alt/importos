'use client'

import { useActionState } from 'react'
import { Nome, Numero, usePrivacidade } from '@/components/privacidade/Privacidade'
import { ocultaNome } from '@/lib/privacidade'
import { criarLocalEstoque, salvarEstadoLocalEstoque } from '@/actions/central-est-local'
import { rotulosLocalEstoque, tiposLocalEstoque, type ResultadoLocalEstoque } from '@/lib/central/est-local'

type Local = { id: string; codigo: string; nome: string; tipo: string; ativo: boolean }
const inicial: ResultadoLocalEstoque = { ok: false, mensagem: '' }
const input = 'mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-base text-marinho focus-visible:outline-marinho'
const botao = 'min-h-11 rounded-lg bg-marinho px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marinho disabled:opacity-50'

function Resposta({ resultado }: { resultado: ResultadoLocalEstoque }) {
  if (!resultado.mensagem) return null
  return <p role={resultado.ok ? 'status' : 'alert'} className={resultado.ok ? 'text-sm text-emerald-800' : 'text-sm text-red-800'}>{resultado.mensagem}</p>
}

function FormCadastro() {
  const [resultado, enviar, pendente] = useActionState(criarLocalEstoque, inicial)
  return <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4" aria-label="Cadastro de local">
    <h2 className="font-bold text-marinho">Cadastrar local</h2>
    <form action={enviar} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="min-w-0 text-sm font-semibold text-marinho">Código
          <input className={input} name="codigo" placeholder="Ex.: DEPOSITO-SP" autoComplete="off" maxLength={32} required />
        </label>
        <label className="min-w-0 text-sm font-semibold text-marinho">Nome
          <input className={input} name="nome" autoComplete="off" minLength={2} maxLength={120} required />
        </label>
        <label className="min-w-0 text-sm font-semibold text-marinho">Tipo
          <select className={input} name="tipo" defaultValue="" required>
            <option value="" disabled>Selecione</option>
            {tiposLocalEstoque.map(t => <option key={t} value={t}>{rotulosLocalEstoque[t]}</option>)}
          </select>
        </label>
      </div>
      <button className={botao} disabled={pendente} type="submit">{pendente ? 'Salvando…' : 'Cadastrar local'}</button>
      <Resposta resultado={resultado} />
    </form>
  </section>
}

function FormEstado({ local }: { local: Local }) {
  const [resultado, enviar, pendente] = useActionState(salvarEstadoLocalEstoque, inicial)
  const esconderNome = ocultaNome(usePrivacidade().nivel)
  const acao = local.ativo ? 'Desativar' : 'Reativar'
  return <form action={enviar} className="space-y-2">
    <input name="localId" type="hidden" value={local.id} />
    <input name="ativo" type="hidden" value={String(!local.ativo)} />
    <button className={botao} type="submit" disabled={pendente} aria-label={esconderNome ? acao + ' local' : acao + ' ' + local.nome}>{pendente ? 'Salvando…' : acao}</button>
    <Resposta resultado={resultado} />
  </form>
}

export function EstLocalView({ locais, podeAlterar }: { locais: Local[]; podeAlterar: boolean }) {
  return <div className="space-y-4">
    {podeAlterar ? <FormCadastro /> : <p className="text-sm text-slate-600">Só o dono do espaço pode cadastrar, ativar ou desativar locais.</p>}
    <div className="grid gap-3 lg:grid-cols-3">
      {tiposLocalEstoque.map(tipo => {
        const grupo = locais.filter(l => l.tipo === tipo)
        const ativos = grupo.filter(l => l.ativo).length
        return <section key={tipo} className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-white p-4" aria-label={rotulosLocalEstoque[tipo]}>
          <header>
            <h2 className="font-bold text-marinho">{rotulosLocalEstoque[tipo]}</h2>
            <p className="text-xs text-slate-600">Locais ativos: <Numero>{ativos}</Numero></p>
          </header>
          {grupo.length > 0 ? <ul className="divide-y divide-slate-200">
            {grupo.map(l => <li key={l.id} className="space-y-2 py-3">
              <div className="min-w-0 break-words">
                <p className="font-semibold text-marinho"><Nome>{l.nome}</Nome></p>
                <p className="text-xs text-slate-700"><Nome>{l.codigo}</Nome> · {l.ativo ? 'Ativo' : 'Inativo'}</p>
              </div>
              {podeAlterar && <FormEstado local={l} />}
            </li>)}
          </ul> : <p className="text-sm text-slate-600">Nenhum local cadastrado.</p>}
        </section>
      })}
    </div>
  </div>
}
