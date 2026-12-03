import { describe, expect, it } from 'vitest'
import { conferirSaidasEmLote } from '../src/lib/central/saidas-lote'
import type { ItemNfeEntrada, PreviaNfeEntrada } from '../src/lib/central/nfe-entrada'
import { lerPedidosArquivo, type PedidoArquivo } from '../src/lib/central/pedidos-arquivo'

function pedido(pedido: string, canal: PedidoArquivo['canal'] = 'SHOPEE'): PedidoArquivo {
  return { canal, pedido, itens: [{ item: '01', sku: '0045', quantidade: 2, linha: 2 }], data: '2026-01-15', status: 'ENVIADO', logistica: 'PROPRIO' }
}
function item(pedidoInformado?: string, parcial: Partial<ItemNfeEntrada> = {}): ItemNfeEntrada {
  return {
    numero: 1, codigo: '0045', nome: 'Produto fictício', ncm: '12345678', cfop: '5102', unidade: 'UN', quantidade: '2',
    totalCentavos: 100, somaNoTotal: true, pedidoInformado, unitarioDeclarado: null,
    acrescimos: { frete: null, seguro: null, desconto: null, outras: null }, ...parcial,
  }
}
function nota(pedido: string, num: number, parcial: Partial<PreviaNfeEntrada> = {}): PreviaNfeEntrada {
  return {
    chave: String(num).padStart(44, '0'), numero: String(num), serie: '1', emissao: '2026-01-15', natureza: 'Venda fictícia',
    emitente: 'Emitente fictício', docEmitente: '00000000000000', destinatario: 'Destinatário fictício', docDestinatario: '00000000000',
    ambiente: '1', direcaoEmitente: '1', finalidade: '1', protocolo: { status: '100', numero: '01', declaraAutorizacao: true },
    itens: [item(pedido)], totais: { produtos: 100, nota: 200, frete: 0, seguro: 0, desconto: 0, outras: 0, icms: 0, ipi: 0, pis: 0, cofins: 0 },
    cobranca: null, diferencaProdutos: 0, ...parcial,
  }
}

describe('lote local de NF-e de saída e pedidos', () => {
  it('preserva zeros e canal e só confere os campos que existem no CSV', () => {
    const { pedidos } = lerPedidosArquivo('canal;pedido;item;sku;quantidade;logistica;status;data\nSHOPEE;000123;01;0045;2;PROPRIO;ENVIADO;2026-01-15\nAMAZON;000124;01;0045;2;PROPRIO;ENVIADO;2026-01-15', '2026-01-16')
    const r = conferirSaidasEmLote(pedidos, [
      { nome: 'primeiro.xml', nota: nota('123', 1) },
      { nome: 'segundo.xml', nota: nota('000123', 2) },
      { nome: 'terceiro.xml', nota: nota('000124', 3) },
    ], 'SHOPEE')
    expect(r.linhas.map(l => [l.nome, l.pedido, l.situacao])).toEqual([
      ['primeiro.xml', '123', 'sem_vinculo'], ['segundo.xml', '000123', 'compativel'], ['terceiro.xml', '000124', 'sem_vinculo'],
    ])
    expect(r.linhas[1].pendencias).toEqual([])
    expect(r.pedidosSemXml).toEqual([])
  })
  it('não atribui pedidos quando falta declaração em uma linha ou os itens declaram pedidos diferentes', () => {
    const r = conferirSaidasEmLote([pedido('001'), pedido('002'), pedido('001', 'AMAZON')], [
      { nome: 'parcial.xml', nota: nota('001', 1, { itens: [item('001'), item(undefined, { numero: 2 })] }) },
      { nome: 'misto.xml', nota: nota('001', 2, { itens: [item('001'), item('002', { numero: 2 })] }) },
    ], 'SHOPEE')
    expect(r.linhas.every(l => l.situacao === 'sem_vinculo' && l.pedido === undefined)).toBe(true)
    expect(r.pedidosSemXml).toEqual(['001', '002'])
  })
  it('marca os dois exemplares da mesma chave, e uma chave distinta no pedido não é fracionamento presumido', () => {
    const r = conferirSaidasEmLote([pedido('001')], [
      { nome: 'original.xml', nota: nota('001', 1) },
      { nome: 'copia.xml', nota: nota('001', 1) },
      { nome: 'outra.xml', nota: nota('001', 2) },
    ], 'SHOPEE')
    expect(r.linhas.map(l => l.situacao)).toEqual(['duplicada', 'duplicada', 'divergente'])
    expect(r.linhas[2].pendencias.join(' ')).toMatch(/mais de uma chave.*fracionamento/i)
    expect(r.pedidosSemXml).toEqual([])
  })
  it('reaproveita verificações de quantidade, protocolo e homologação; vínculo não equivale a compatibilidade', () => {
    const r = conferirSaidasEmLote([pedido('001'), pedido('002')], [
      { nome: 'sem-protocolo.xml', nota: nota('001', 1, { protocolo: null, ambiente: '2', itens: [item('001', { quantidade: '3' })] }) },
      { nome: 'devolucao.xml', nota: nota('002', 2, { finalidade: '4' }) },
    ], 'SHOPEE')
    expect(r.linhas.map(l => l.situacao)).toEqual(['divergente', 'divergente'])
    expect(r.linhas[0].pendencias.join(' ')).toMatch(/protocolo.*homologação.*quantidade/i)
    expect(r.linhas[1].pendencias.join(' ')).toMatch(/finalidade normal/)
  })
})
