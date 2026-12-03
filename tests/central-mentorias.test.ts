import {describe,expect,it} from 'vitest'
import {dataMentoria,diasRestantesMentoria,fimMentoria,lerAulaMentoria,lerCadastroMentoria,lerVendaMentoria,limiteAulas,proximaAula} from '../src/lib/central/mentorias'
const iso=(d:Date)=>d.toISOString().slice(0,10)
describe('Mentorias: datas de acesso e cadastro',()=>{
 it('inclui o dia de início nos 45 dias da bolsa e sinaliza 7 dias antes',()=>{
  const fim=fimMentoria(dataMentoria('2026-11-17')!,'BOLSISTA_CAMILA')
  expect(iso(fim)).toBe('2026-12-31')
  expect(diasRestantesMentoria(fim,dataMentoria('2026-12-24')!)).toBe(7)
  expect(diasRestantesMentoria(fim,dataMentoria('2027-01-01')!)).toBe(-1)
 })
 it('encerra no dia anterior ao aniversário, inclusive em ano bissexto',()=>{
  expect(iso(fimMentoria(dataMentoria('2026-12-03')!,'MENTORIA'))).toBe('2027-12-02')
  expect(iso(fimMentoria(dataMentoria('2024-02-29')!,'MENTORIA'))).toBe('2025-02-28')
  expect(dataMentoria('2026-02-29')).toBeNull()
 })
 it('valida cadastro com nome e modalidade',()=>{
  const form=new FormData()
  form.set('nome','  Pessoa Fictícia  ');form.set('inicio','2026-11-17');form.set('modalidade','BOLSISTA_CAMILA')
  expect(lerCadastroMentoria(form)?.nome).toBe('Pessoa Fictícia')
  expect(iso(lerCadastroMentoria(form)!.fim)).toBe('2026-12-31')
  form.set('modalidade','ADMIN');expect(lerCadastroMentoria(form)).toBeNull()
 })
})

describe('Histórico detalhado de aulas',()=>{
 it('normaliza o tema e lê a contagem esperada (o limite é conferido pela modalidade)',()=>{
  const f=new FormData();f.set('id','aluno-teste');f.set('aulas','5');f.set('tema','  Revisão dos custos  ');f.set('data','2026-12-03')
  const hoje=dataMentoria('2026-12-03')!
  expect(lerAulaMentoria(f,hoje)).toMatchObject({id:'aluno-teste',aulas:5,tema:'Revisão dos custos',data:hoje})
  f.set('aulas','12');expect(lerAulaMentoria(f,hoje)?.aulas).toBe(12)
  f.set('aulas','-1');expect(lerAulaMentoria(f,hoje)).toBeNull()
 })
 it('mentorado tem 6 aulas; bolsista da Camila registra aulas gratuitas sem limite',()=>{
  expect(limiteAulas('MENTORIA')).toBe(6)
  expect(limiteAulas('BOLSISTA_CAMILA')).toBeNull()
  expect(proximaAula('MENTORIA',5,5)).toEqual({ok:true,numero:6})
  expect(proximaAula('MENTORIA',6,6)).toEqual({ok:false,motivo:'LIMITE'})
  expect(proximaAula('BOLSISTA_CAMILA',0,0)).toEqual({ok:true,numero:1})
  expect(proximaAula('BOLSISTA_CAMILA',6,6)).toEqual({ok:true,numero:7})
  expect(proximaAula('BOLSISTA_CAMILA',30,30)).toEqual({ok:true,numero:31})
 })
 it('recusa quando a contagem derivada de men_aula mudou desde a tela',()=>{
  expect(proximaAula('MENTORIA',3,2)).toEqual({ok:false,motivo:'CONTADOR'})
  expect(proximaAula('BOLSISTA_CAMILA',1,0)).toEqual({ok:false,motivo:'CONTADOR'})
 })
 it('rejeita aula futura, data impossível e tema vazio',()=>{
  const f=new FormData();f.set('id','aluno-teste');f.set('aulas','2');f.set('tema','Revisão');f.set('data','2026-12-04')
  const hoje=dataMentoria('2026-12-03')!
  expect(lerAulaMentoria(f,hoje)).toBeNull()
  f.set('data','2026-11-31');expect(lerAulaMentoria(f,hoje)).toBeNull()
  f.set('data','2026-12-03');f.set('tema','  ');expect(lerAulaMentoria(f,hoje)).toBeNull()
 })
})

it('aceita anotação opcional em texto e preserva os limites no servidor',()=>{
 const f=new FormData();f.set('id','aluno-teste');f.set('aulas','2');f.set('tema','Revisão');f.set('data','2026-12-03')
 const hoje=dataMentoria('2026-12-03')!
 expect(lerAulaMentoria(f,hoje)?.anotacoes).toBeNull()
 f.set('anotacoes','  \n  ');expect(lerAulaMentoria(f,hoje)?.anotacoes).toBeNull()
 f.set('anotacoes','  Linha 1\r\nLinha 2  ');expect(lerAulaMentoria(f,hoje)?.anotacoes).toBe('Linha 1\nLinha 2')
 f.set('anotacoes','x'.repeat(500));expect(lerAulaMentoria(f,hoje)?.anotacoes?.length).toBe(500)
 f.set('anotacoes','x'.repeat(501));expect(lerAulaMentoria(f,hoje)).toBeNull()
 f.set('anotacoes','a\u0000b');expect(lerAulaMentoria(f,hoje)).toBeNull()
 f.set('anotacoes',new Blob(['teste']),'nota.txt');expect(lerAulaMentoria(f,hoje)).toBeNull()
})

it('prepara venda genérica com parcelas exatas sem reaproveitar dados da ficha',()=>{
 const f=new FormData(),hoje=dataMentoria('2026-12-03')!
 f.set('alunoId','aluno-teste');f.set('emissao','2026-12-01');f.set('valor','1200,01');f.set('prazos','0/30/60')
 f.set('descricao','Nome do aluno');f.set('contraparte','Nome do aluno')
 const chave='534f147c-2887-4426-8ce8-8f6576ece119'
 const r=lerVendaMentoria(f,chave,hoje)!
 expect(r.conta).toMatchObject({chave,tipo:'RECEBER',descricao:'Venda de mentoria'})
 expect(r.conta.contraparte).toBeUndefined()
 expect(r.conta.parcelas.map(p=>p.valorCentavos)).toEqual([40001,40000,40000])
 f.set('prazos','30/30');expect(lerVendaMentoria(f,chave,hoje)).toBeNull()
 f.set('prazos','0');f.set('emissao','2026-12-04');expect(lerVendaMentoria(f,chave,hoje)).toBeNull()
})
