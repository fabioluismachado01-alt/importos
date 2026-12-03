import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PrivacidadeProvider } from '@/components/privacidade/Privacidade'
import { HistoricoXmlEntrada } from '@/components/fiscal/RegistroXmlEntrada'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { resumirHistoricoFiscalCsv } from '@/lib/central/fiscal-historico-resumo'

const h=vi.hoisted(()=>({
  membro:vi.fn(), empresa:vi.fn(), produtos:vi.fn(), registros:vi.fn(),
}))
vi.mock('@/lib/prisma',()=>({
  prisma:{
    workspace_membro:{findUnique:h.membro},
    empresa:{findUnique:h.empresa},
    produto_catalogo:{findMany:h.produtos},
    fis_entrada_registro:{findMany:h.registros},
  },
}))
vi.mock('@/actions/fiscal-entrada',()=>({lerVinculosEntradaFiscal:vi.fn(),registrarEntradaFiscal:vi.fn()}))
import { carregarRegistroFiscal } from '@/lib/central/fiscal-registro-server'

const registro={
  id:'ID-NAO-EXPORTAR', chave:'CHAVE-NAO-EXPORTAR', numero:'000345', serie:'002', ambiente:'1',
  emitente:'FORNECEDOR-NAO-EXPORTAR', quantidade_itens:777, total_centavos:99999, cpf:'CPF-NAO-EXPORTAR',
  emissao:new Date('2026-11-22T00:00:00Z'), created_at:new Date('2026-12-01T01:00:00Z'),
}

beforeEach(()=>{
  vi.resetAllMocks()
  vi.stubEnv('CENTRAL_FISCAL_REGISTRO','1')
  h.membro.mockResolvedValue({role:'OWNER',workspace:{ativo:true}})
  h.empresa.mockResolvedValue({cnpj:'CNPJ-NAO-EXPORTAR',razao_social:'Nome da empresa'})
  h.produtos.mockResolvedValue([])
  h.registros.mockResolvedValue([registro])
})

describe('Histórico fiscal em banco vinculado',()=>{
  it('mantém a consulta restrita ao espaço autorizado e respeita o limite',async()=>{
    const r=await carregarRegistroFiscal('ws-1','u-1')
    expect(r?.registros).toMatchObject([{id:registro.id,criadoEm:'2026-12-01T01:00:00.000Z'}])
    expect(h.registros).toHaveBeenCalledWith(expect.objectContaining({where:{workspace_id:'ws-1'},take:15}))
  })
  it('permite a prévia local se faltar exatamente a tabela de registro',async()=>{
    h.registros.mockRejectedValue({code:'P2021',meta:{modelName:'fis_entrada_registro',table:'public.fis_entrada_registro'}})
    await expect(carregarRegistroFiscal('ws-1','u-1')).resolves.toBeNull()
    h.registros.mockRejectedValue({code:'P2021',meta:{modelName:'fis_entrada_registro',table:'(not available)'}})
    await expect(carregarRegistroFiscal('ws-1','u-1')).resolves.toBeNull()
  })
  it('não oculta falhas em tabelas diferentes ou outros erros de banco',async()=>{
    const outro={code:'P2021',meta:{modelName:'fis_entrada_registro',table:'public.empresa'}}
    h.registros.mockRejectedValue(outro)
    await expect(carregarRegistroFiscal('ws-1','u-1')).rejects.toBe(outro)
    const permissao={code:'P1010'}
    h.registros.mockRejectedValue(permissao)
    await expect(carregarRegistroFiscal('ws-1','u-1')).rejects.toBe(permissao)
    h.empresa.mockRejectedValue(outro)
    await expect(carregarRegistroFiscal('ws-1','u-1')).rejects.toBe(outro)
  })
  it('não consulta dados fiscais sem acesso ou quando a função está desligada',async()=>{
    h.membro.mockResolvedValue({role:'MEMBER',workspace:{ativo:true}})
    await expect(carregarRegistroFiscal('ws-1','u-1')).resolves.toBeNull()
    vi.stubEnv('CENTRAL_FISCAL_REGISTRO','0')
    await expect(carregarRegistroFiscal('ws-1','u-1')).resolves.toBeNull()
    expect(h.registros).not.toHaveBeenCalled()
  })
})

describe('Resumo de conferências para repasse',()=>{
  it('só serializa contagem agregada, ambiente conhecido e mês local; ignora campos injetados',()=>{
    const r={...registro, criadoEm:registro.created_at.toISOString(), sku:'SKU-NAO-EXPORTAR', cnpj:'CNPJ-NAO-EXPORTAR'}
    const csv=resumirHistoricoFiscalCsv([r,r,{...r,ambiente:'=FUNCAO()'},{...r,ambiente:'2',criadoEm:'2026-12-03T15:15:00Z'}])
    expect(csv.split('\r\n')).toEqual(['mes;ambiente;conferencias','2026-12;Homologação;1','2026-11;Produção indicada;2','2026-11;Não informado;1',''])
    expect(csv).not.toMatch(/NAO-EXPORTAR|99999|777|FUNCAO|000345|2026-12-03/)
  })
})

describe('Renderização do histórico com privacidade oficial',()=>{
  it('oculta identificadores e nomes no nível 1, valores no 2 e linhas e exportação no 3',async()=>{
    const dados=(await carregarRegistroFiscal('ws-1','u-1'))!
    const render=(nivelInicial:0|1|2|3)=>renderToStaticMarkup(createElement(PrivacidadeProvider,{
      nivelInicial,children:createElement(HistoricoXmlEntrada,{registros:dados.registros}),
    }))
    expect(render(0)).toMatch(/CHAVE-NAO-EXPORTAR/)
    expect(render(0)).toContain('Ver SKUs registrados')
    expect(render(1)).not.toMatch(/CHAVE-NAO-EXPORTAR|FORNECEDOR-NAO-EXPORTAR|Ver SKUs registrados/)
    expect(render(1)).toContain('999,99')
    expect(render(2)).not.toContain('999,99')
    expect(render(2)).toContain('777')
    expect(render(3)).not.toMatch(/777|Baixar resumo/)
  })
})
