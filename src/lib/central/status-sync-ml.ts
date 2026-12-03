export type EstadoInicialML = { tipo:'desconectado'|'semRegistro'|'indisponivel' } | { tipo:'registrado'; instante:string }
export type ResultadoSyncML = 'sincronizando'|'sucesso'|'parcial'|'erro'
export type AtualizacaoSyncML = { resultado:ResultadoSyncML; instante:string }

export function classificarSyncML(sincronizados:number, erros:number):Exclude<ResultadoSyncML,'sincronizando'> {
  return erros === 0 ? 'sucesso' : sincronizados > 0 ? 'parcial' : 'erro'
}

export function estadoLocalRelevante(base:EstadoInicialML, local:AtualizacaoSyncML|null) {
  if (!local || base.tipo === 'desconectado') return null
  if (local.resultado !== 'sincronizando' && base.tipo === 'registrado' && Date.parse(base.instante) > Date.parse(local.instante)) return null
  return local
}
