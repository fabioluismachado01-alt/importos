import { revalidatePath } from 'next/cache'

// V-10 (ARQUITETURA.md 3.1, item 3): as actions continuam chamando revalidatePath
// com os caminhos antigos; isto acrescenta a invalidação de todo o app, para as
// URLs novas (que reexportam as páginas antigas) também mostrarem o dado novo.
// App de um usuário só: o custo é desprezível.
export function revalidarCentral() {
  revalidatePath('/', 'layout')
}
