'use client'

import { useState, type FormEvent } from 'react'
import { Nome, Numero, usePrivacidade } from '@/components/privacidade/Privacidade'
import { ocultaNome, ocultaTudo } from '@/lib/privacidade'
import { CANAIS_PEDIDOS_ARQUIVO, lerPedidosArquivo, LIMITE_CSV_PEDIDOS, modeloCsvPedidos, type CanalPedidoArquivo } from '@/lib/central/pedidos-arquivo'
import { decodificarXmlNfe, LIMITE_PREVIA_NFE } from '@/lib/central/nfe-entrada'
import { lerNfeSaidaXml } from '@/lib/central/nfe-saida'
import { conferirSaidasEmLote } from '@/lib/central/saidas-lote'

const MAX_XML = 25
const MAX_LOTE = 10_000_000
const input = 'mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-[#8A8270] bg-white px-3 py-2 text-base'
const button = 'min-h-11 rounded-[10px] bg-marinho px-4 py-2 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60'
const rotulos = {
  compativel: 'Itens compatíveis',
  divergente: 'Conferir divergência',
  sem_vinculo: 'Sem vínculo inequívoco',
  duplicada: 'Chave repetida',
} as const
const dia = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: 'America/Sao_Paulo' })
const erroCsv = 'Não foi possível ler o CSV. Confira se ele segue o modelo da Central.'
type Resultado = ReturnType<typeof conferirSaidasEmLote>
type Relatorio = { conferencia: Resultado; invalidos: string[] }

export function SaidasEmLote() {
  const { nivel } = usePrivacidade()
  const ocultarIdentificadores = ocultaNome(nivel)
  const ocultarDetalhes = ocultaTudo(nivel)
  const [relatorio, setRelatorio] = useState<Relatorio|null>(null)
  const [erro, setErro] = useState('')
  const [lendo, setLendo] = useState(false)
  const limpar = () => { setRelatorio(null); setErro('') }

  async function conferir(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (lendo) return
    limpar()
    const dados = new FormData(e.currentTarget)
    const canal = CANAIS_PEDIDOS_ARQUIVO.find(c => c === dados.get('canal')) as CanalPedidoArquivo|undefined
    const csv = dados.get('csv')
    const arquivos = dados.getAll('xml').filter((a): a is File => a instanceof File && a.size > 0)
    if (!canal || !(csv instanceof File) || !csv.size || csv.size > LIMITE_CSV_PEDIDOS) {
      setErro('Selecione o marketplace e um CSV de até 100 KB.')
      return
    }
    if (!arquivos.length || arquivos.length > MAX_XML || arquivos.reduce((n, a) => n + a.size, 0) > MAX_LOTE) {
      setErro('Selecione de 1 a 25 XMLs, até 10 MB no total.')
      return
    }
    setLendo(true)
    try {
      let pedidos: ReturnType<typeof lerPedidosArquivo>['pedidos']
      try { pedidos = lerPedidosArquivo(await csv.text(), dia.format(new Date())).pedidos }
      catch { setErro(erroCsv); return }
      if (!pedidos.some(p => p.canal === canal)) {
        setErro('O CSV não contém pedidos do marketplace selecionado.')
        return
      }
      const docs: { nome: string; nota: ReturnType<typeof lerNfeSaidaXml> }[] = []
      const invalidos: string[] = []
      for (const arquivo of arquivos) {
        try {
          if (arquivo.size > LIMITE_PREVIA_NFE) throw new RangeError()
          const nota = lerNfeSaidaXml(decodificarXmlNfe(await arquivo.arrayBuffer()))
          docs.push({ nome: arquivo.name, nota })
        } catch {
          invalidos.push(arquivo.name)
        }
      }
      setRelatorio({ conferencia: conferirSaidasEmLote(pedidos, docs, canal), invalidos })
    } catch { setErro('Não foi possível concluir a conferência local. Confira os arquivos e tente novamente.') }
    finally { setLendo(false) }
  }

  const linhas = relatorio?.conferencia.linhas ?? []
  const semXml = relatorio?.conferencia.pedidosSemXml ?? []
  const contar = (sit: keyof typeof rotulos) => linhas.filter(l => l.situacao === sit).length

  return <section className="space-y-4 rounded-[14px] border border-[#E7E1D2] bg-white p-4 sm:p-6" aria-labelledby="fiscal-saidas-lote">
    <h2 id="fiscal-saidas-lote" className="text-lg font-bold text-marinho">Conferir pedidos e XMLs em lote</h2>
    <p className="text-sm text-[#5B6472]">Compare até 25 notas de um marketplace com o CSV no modelo da Central. A checagem compara vínculos, SKUs e quantidades. Não valida a autorização atual, não compara valor bruto e não emite nada.</p>
    <form onSubmit={conferir} onChange={limpar}>
      <fieldset disabled={lendo} className="grid min-w-0 gap-3 sm:grid-cols-3">
        <label className="min-w-0 text-sm font-semibold">Marketplace
          <select className={input} name="canal" required defaultValue=""><option value="" disabled>Selecione</option>{CANAIS_PEDIDOS_ARQUIVO.map(c => <option key={c} value={c}>{c.replaceAll('_', ' ')}</option>)}</select>
        </label>
        <label className="min-w-0 text-sm font-semibold">CSV de pedidos
          <input className={input + (ocultarIdentificadores ? ' text-transparent file:text-marinho' : '')} type="file" name="csv" accept=".csv,text/csv" required />
        </label>
        <label className="min-w-0 text-sm font-semibold">XMLs de saída
          <input className={input + (ocultarIdentificadores ? ' text-transparent file:text-marinho' : '')} type="file" name="xml" accept=".xml,application/xml,text/xml" multiple required />
        </label>
        <div className="sm:col-span-3"><button className={button} type="submit">{lendo ? 'Conferindo…' : 'Conferir lote'}</button></div>
      </fieldset>
    </form>
    <details className="rounded-lg bg-[#F6F3EC] p-3 text-sm"><summary className="cursor-pointer font-semibold">Ver modelo do CSV</summary><pre className="mt-2 whitespace-pre-wrap break-all text-xs">{modeloCsvPedidos}</pre></details>
    {erro && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">{erro}</p>}
    {relatorio && <div aria-label="Resultado da conferência em lote" role="region" className="space-y-3">
      <p role="status" className="text-sm font-semibold">Conferência concluída. Nenhum arquivo foi enviado, transmitido ou registrado.</p>
      <ul className="flex flex-wrap gap-2 text-xs">
        {Object.entries(rotulos).map(([chave, rotulo]) => <li key={chave} className="rounded-full bg-[#F6F3EC] px-3 py-1 font-medium">{rotulo}: <Numero>{contar(chave as keyof typeof rotulos)}</Numero></li>)}
        <li className="rounded-full bg-[#F6F3EC] px-3 py-1">XMLs não lidos: <Numero>{relatorio.invalidos.length}</Numero></li>
        <li className="rounded-full bg-[#F6F3EC] px-3 py-1">Pedidos sem XML vinculado: <Numero>{semXml.length}</Numero></li>
      </ul>
      {!ocultarDetalhes && <>
        <ul className="divide-y divide-[#E7E1D2]">
          {linhas.map((l, i) => <li className="space-y-1 break-words py-3 text-sm" key={i}>
            <p><strong>{rotulos[l.situacao]}</strong> · <Nome>{l.nome}</Nome>{l.pedido && <> · Pedido <Nome>{l.pedido}</Nome></>}</p>
            {ocultarIdentificadores ? (l.pendencias.length > 0 && <p className="text-xs text-[#5B6472]">Detalhes ocultos pelo modo privacidade.</p>) :
              l.pendencias.length > 0 && <ul className="list-disc space-y-1 pl-5 text-xs">{l.pendencias.map((d, j) => <li key={j}>{d}</li>)}</ul>}
          </li>)}
          {relatorio.invalidos.map((n, i) => <li className="break-words py-3 text-sm" key={'invalido-'+i}><strong>XML não lido</strong> · <Nome>{n}</Nome>. Confira se é uma nota normal de saída de até 1 MB.</li>)}
        </ul>
        {semXml.length > 0 && (ocultarIdentificadores || <details className="rounded-lg bg-[#F6F3EC] p-3 text-sm">
          <summary className="cursor-pointer font-semibold">Listar pedidos sem XML vinculado</summary><ul className="mt-2 max-h-56 space-y-1 overflow-auto">{semXml.map(p => <li key={p}><Nome>{p}</Nome></li>)}</ul>
        </details>)}
      </>}
    </div>}
  </section>
}
