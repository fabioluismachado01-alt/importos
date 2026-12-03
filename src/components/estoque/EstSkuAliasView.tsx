'use client'

import { useActionState } from 'react'
import { Nome, usePrivacidade } from '@/components/privacidade/Privacidade'
import { ocultaNome } from '@/lib/privacidade'
import { criarSkuAlias, removerSkuAlias } from '@/actions/central-est-sku-alias'
import { canaisSkuAlias, type ResultadoSkuAlias } from '@/lib/central/est-sku-alias'

type Vinculo = { id: string; canal: string; alias: string; produto: { nome: string; sku_interno: string | null; ativo: boolean } }
const inicial: ResultadoSkuAlias = { ok: false, mensagem: '' }
const input = 'mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-base text-marinho focus-visible:outline-marinho'
const botao = 'min-h-11 rounded-lg bg-marinho px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marinho disabled:opacity-50'

function Resposta({ resultado }: { resultado: ResultadoSkuAlias }) {
  if (!resultado.mensagem) return null
  return <p role={resultado.ok ? 'status' : 'alert'} className={resultado.ok ? 'text-sm text-emerald-800' : 'text-sm text-red-800'}>{resultado.mensagem}</p>
}

function CadastroAlias() {
  const [res, enviar, pendente] = useActionState(criarSkuAlias, inicial)
  return <form action={enviar} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
    <h2 className="font-bold text-marinho">Cadastrar apelido</h2>
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="min-w-0 text-sm font-semibold text-marinho">Canal
        <select className={input} name="canal" defaultValue="" required>
          <option value="" disabled>Selecione</option>
          {canaisSkuAlias.map(c => <option key={c} value={c}>{c.replaceAll('_', ' ')}</option>)}
        </select>
      </label>
      <label className="min-w-0 text-sm font-semibold text-marinho">SKU no CSV<input className={input} name="alias" maxLength={100} autoComplete="off" required /></label>
      <label className="min-w-0 text-sm font-semibold text-marinho">SKU interno no catálogo<input className={input} name="skuInterno" maxLength={100} autoComplete="off" required /></label>
    </div>
    <button className={botao} type="submit" disabled={pendente}>{pendente ? 'Salvando…' : 'Cadastrar apelido'}</button>
    <Resposta resultado={res} />
  </form>
}

function RemoverAlias({ vinculo }: { vinculo: Vinculo }) {
  const [res, enviar, pendente] = useActionState(removerSkuAlias, inicial)
  const esconderNome = ocultaNome(usePrivacidade().nivel)
  return <form action={enviar} className="space-y-2">
    <input name="aliasId" type="hidden" value={vinculo.id} />
    <button type="submit" disabled={pendente} aria-label={esconderNome ? 'Remover vínculo de SKU' : 'Remover o apelido ' + vinculo.alias}
      className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-marinho focus-visible:outline-marinho">{pendente ? 'Removendo…' : 'Remover vínculo'}</button>
    <Resposta resultado={res} />
  </form>
}

export function EstSkuAliasView({ vinculos, podeAlterar }: { vinculos: Vinculo[]; podeAlterar: boolean }) {
  return <div className="space-y-4">
    {podeAlterar ? <CadastroAlias /> : <p className="text-sm text-slate-700">Somente o dono do espaço pode alterar o mapa de apelidos.</p>}
    <section aria-label="Apelidos cadastrados" className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="font-bold text-marinho">Apelidos cadastrados</h2>
      {!vinculos.length ? <p className="mt-2 text-sm text-slate-700">Nenhum apelido cadastrado.</p> : <ul className="divide-y divide-slate-200">
        {vinculos.map(v => <li key={v.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
          <div className="min-w-0 break-words">
            <p className="text-xs font-bold text-slate-700">{v.canal.replaceAll('_', ' ')}</p>
            <p className="font-semibold text-marinho"><Nome>{v.alias}</Nome> → {v.produto.sku_interno ? <Nome>{v.produto.sku_interno}</Nome> : 'Sem SKU interno'}</p>
            <p className="text-xs text-slate-700"><Nome>{v.produto.nome}</Nome>{!v.produto.ativo ? ' · Produto inativo' : ''}</p>
          </div>
          {podeAlterar && <RemoverAlias vinculo={v} />}
        </li>)}
      </ul>}
    </section>
  </div>
}
