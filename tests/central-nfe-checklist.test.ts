import {describe,expect,it} from 'vitest'
import {montarChecklistEntradaNfe} from '../src/lib/central/nfe-checklist'

describe('Checklist sanitizado da entrada nacional',()=>{
 it('lista tarefas por área e por ordem, com conversão, custo e duplicidade',()=>{
  const doc='O total dos produtos da nota diverge da soma das linhas.'
  const t=montarChecklistEntradaNfe({gerais:[doc],estoque:[{pendencias:[]},{pendencias:['O SKU está repetido no catálogo.','Explique a conversão ou a diferença de quantidade.','Informe o custo por unidade de estoque, maior que zero, com até quatro casas decimais.']}],pendenciasFinanceiro:[doc,'Parcela 3: número repetido.','Parcela 2: número repetido.']})
  expect(t).toContain('Linha 2 da simulação: Corrigir SKU duplicado')
  expect(t).toMatch(/Justificar conversão.*\n.*custo unitário/)
  expect(t.match(/Corrigir identificador de parcela repetido/g)).toHaveLength(1)
  expect(t).toContain('Resolver primeiro as pendências do documento.')
 })
 it('não reproduz dados ou avisos livres e não equivale a autorização',()=>{
  const ficticio='Empresa Privada; 12.345.678/0001-99; R$ 419,00; SKU-FICTICIO; <NFe chave="secreta">'
  const t=montarChecklistEntradaNfe({gerais:[ficticio],estoque:[{pendencias:[ficticio]}],pendenciasFinanceiro:['Parcela 1: '+ficticio]})
  for(const s of ['Privada','12.345','419','SKU-FICTICIO','<NFe','secreta'])expect(t).not.toContain(s)
  expect(t).toContain('não autoriza lançamentos')
  expect(t).toContain('Consultar a pendência de cobrança na tela.')
 })
})
