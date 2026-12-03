import {describe,expect,it} from 'vitest'
import {centavosXml,dvChaveNfe,validarChaveNfe} from '../src/lib/central/nfe-entrada'
describe('Prévia nacional NF-e',()=>{
 it('valida dígito de acesso numérico e alfanumérico',()=>{
  const comum='3526121234567800019555001000000123112345678'
  const alfa='352612AB12CD34EF560155001000000123112345678'
  for(const base of [comum,alfa]){
   expect(base).toHaveLength(43)
   const dv=dvChaveNfe(base)
   expect(validarChaveNfe(base+dv)).toBe(base+dv)
   expect(()=>validarChaveNfe(base+((dv+1)%10))).toThrow(/verificador/)
  }
 })
 it('preserva centavos sem arredondar entrada inválida',()=>{
  expect(centavosXml('124.50')).toBe(12450)
  expect(centavosXml('1.2')).toBe(120)
  expect(()=>centavosXml('1.023')).toThrow()
  expect(()=>centavosXml('-1.00')).toThrow()
 })
})
