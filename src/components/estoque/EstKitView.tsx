'use client'

import { useActionState, useState } from 'react'
import { removerKitItem, salvarKitItem } from '@/actions/central-est-kit'
import { Nome, Numero, usePrivacidade } from '@/components/privacidade/Privacidade'
import type { ResultadoKit } from '@/lib/central/est-kit'
import { ocultaNome } from '@/lib/privacidade'

type Produto = { id: string; nome: string; sku_interno: string | null }
type ProdutoKit = Produto & { ativo: boolean }
type Item = { kit: ProdutoKit; componente: ProdutoKit; quantidade: number }
const inicial: ResultadoKit = { ok: false, mensagem: '' }
const input = 'mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-base focus-visible:outline-marinho'
const botao = 'min-h-11 rounded-lg bg-marinho px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50'

function rotulo(p: Produto) {
  return p.sku_interno ? p.nome + ' · ' + p.sku_interno : p.nome
}

function Aviso({ r }: { r: ResultadoKit }) {
  return r.mensagem ? <p role={r.ok ? 'status' : 'alert'} className={r.ok ? 'text-sm text-emerald-800' : 'text-sm text-red-800'}>{r.mensagem}</p> : null
}

function FormComponente({ produtos }: { produtos: Produto[] }) {
  const [r, enviar, pendente] = useActionState(salvarKitItem, inicial)
  const [kit, selecionar] = useState('')
  return <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
    <h2 className="font-bold text-marinho">Adicionar ou atualizar componente</h2>
    <p className="text-sm text-slate-600">Selecione um produto do catálogo para representar o kit. Se o componente já estiver no kit, a quantidade informada substitui a anterior.</p>
    <form action={enviar} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="min-w-0 text-sm font-semibold text-marinho">Produto do kit
          <select name="kitId" className={input} required value={kit} onChange={e => selecionar(e.target.value)}>
            <option value="" disabled>Selecione o kit</option>
            {produtos.map(p => <option key={p.id} value={p.id}>{rotulo(p)}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-sm font-semibold text-marinho">Componente
          <select key={kit} name="componenteId" className={input} required defaultValue="" disabled={!kit}>
            <option value="" disabled>Selecione o componente</option>
            {produtos.filter(p => p.id !== kit).map(p => <option key={p.id} value={p.id}>{rotulo(p)}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-sm font-semibold text-marinho">Unidades por kit
          <input name="quantidade" className={input} type="number" min={1} max={1_000_000} step={1} required defaultValue={1} />
        </label>
      </div>
      <button type="submit" className={botao} disabled={pendente}>{pendente ? 'Salvando…' : 'Salvar componente'}</button>
      <Aviso r={r} />
    </form>
  </section>
}

function RemoverComponente({ item }: { item: Item }) {
  const [r, enviar, pendente] = useActionState(removerKitItem, inicial)
  return <form action={enviar}>
    <input type="hidden" name="kitId" value={item.kit.id} />
    <input type="hidden" name="componenteId" value={item.componente.id} />
    <button className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-marinho disabled:opacity-50"
      type="submit" disabled={pendente} aria-label={'Retirar ' + item.componente.nome + ' do kit ' + item.kit.nome}>{pendente ? 'Retirando…' : 'Retirar do kit'}</button>
    <Aviso r={r} />
  </form>
}

export function EstKitView({ produtos, itens, podeAlterar }: { produtos: Produto[]; itens: Item[]; podeAlterar: boolean }) {
  const oculto = ocultaNome(usePrivacidade().nivel)
  const grupos = new Map<string, Item[]>()
  for (const item of itens) {
    const grupo = grupos.get(item.kit.id)
    if (grupo) grupo.push(item)
    else grupos.set(item.kit.id, [item])
  }
  return <div className="space-y-4">
    {podeAlterar && !oculto && produtos.length >= 2 ? <FormComponente produtos={produtos} /> :
      <p className="text-sm text-slate-600">{!podeAlterar ? 'Só o dono do espaço pode editar kits.' :
        oculto ? 'Para editar, selecione “Tudo visível” no modo privacidade.' : 'Cadastre pelo menos dois produtos ativos para compor um kit.'}</p>}
    {grupos.size === 0 && <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">Nenhum kit configurado.</p>}
    {[...grupos].map(([id, grupo]) => <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-4" key={id}>
      <h2 className="break-words font-bold text-marinho"><Nome>{rotulo(grupo[0].kit)}</Nome>{!grupo[0].kit.ativo && ' (inativo)'}</h2>
      <ul className="divide-y divide-slate-200">
        {grupo.map(i => <li className="flex flex-wrap items-center justify-between gap-2 py-3" key={i.componente.id}>
          <div className="min-w-0 break-words text-sm text-marinho">
            <Nome>{rotulo(i.componente)}</Nome>{!i.componente.ativo && ' (inativo)'}
            <p className="text-xs text-slate-600"><Numero>{i.quantidade}</Numero> por kit</p>
          </div>
          {podeAlterar && !oculto && <RemoverComponente item={i} />}
        </li>)}
      </ul>
    </section>)}
  </div>
}
