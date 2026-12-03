export interface SessionData {
  userId?: string
  email?: string
  nome?: string
  mlOauthNonce?: string // S-08: nonce do state do OAuth do ML em andamento
}
