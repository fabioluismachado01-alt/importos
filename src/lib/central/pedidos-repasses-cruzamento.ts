import type { PedidoArquivo } from './pedidos-arquivo'
import type { RepasseArquivo } from './repasses-arquivo'

type Pedido = Pick<PedidoArquivo,'canal'|'pedido'|'data'|'status'>
type Repasse = Pick<RepasseArquivo,'canal'|'pedido'|'previsto'|'recebido'|'status'>
const chave = (p:Pick<Pedido,'canal'|'pedido'>) => p.canal+':'+p.pedido

export function cruzarPedidosRepasses(pedidos:readonly Pedido[], repasses:readonly Repasse[]) {
  const porPedido = new Map(pedidos.map(p=>[chave(p),p]))
  const porRepasse = new Map(repasses.map(r=>[chave(r),r]))
  const ambas = pedidos.flatMap(p=>{
    const r=porRepasse.get(chave(p))
    if(!r)return []
    return [{pedido:p,repasse:r}]
  })
  const soPedidos = pedidos.filter(p=>!porRepasse.has(chave(p)))
  const soRepasses = repasses.filter(r=>!porPedido.has(chave(r)))
  return {ambas,soPedidos,soRepasses}
}
