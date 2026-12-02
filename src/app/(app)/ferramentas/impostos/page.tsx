import { getImpostosData } from '@/actions/impostos'
import { ImpostosView } from '@/components/ferramentas/ImpostosView'

export const metadata = { title: 'Simulador Tributário' }

export default async function ImpostosPage() {
  const data = await getImpostosData()
  return <ImpostosView data={data} />
}
