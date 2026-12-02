'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import Image from 'next/image'
import { loginAction } from '@/actions/auth'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const result = await loginAction(email, password)

      if (result?.error) {
        setError(result.error)
        setLoading(false)
        return
      }

      router.push('/comando')
      router.refresh()
    } catch (err: any) {
      setError('Não deu para falar com o servidor. Confira sua internet e tente de novo. (' + (err?.message ?? 'sem detalhe') + ')')
      setLoading(false)
    }
  }

  const campo =
    'h-11 w-full rounded-[10px] border border-[#8A8270] bg-white px-3 text-base text-[#14202E] placeholder:text-[#5B6472] focus-visible:border-[#0B1F3A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0B1F3A] md:text-sm'

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center bg-[#061428] p-4">
      {/* Malha de pontos da tela de carregamento (decorativa) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{ backgroundImage: 'radial-gradient(#1C3558 1.2px, transparent 1.2px)', backgroundSize: '28px 28px' }}
      />

      <main className="relative z-10 w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Image src="/brand/logo-horizontal-escuro.svg" alt="Central do Importador" width={240} height={58} priority />
        </div>

        <div className="rounded-2xl bg-white p-7 shadow-[0_24px_64px_rgba(0,0,0,0.35)]">
          <h1 className="text-lg font-bold text-[#14202E]">Entrar</h1>
          <p className="mt-1 text-sm text-[#5B6472]">Sua operação, do contêiner ao lucro.</p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-[13px] font-semibold text-[#14202E]">
                E-mail
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@empresa.com…"
                required
                className={campo}
              />
            </div>

            <div>
              <label htmlFor="login-senha" className="mb-1.5 block text-[13px] font-semibold text-[#14202E]">
                Senha
              </label>
              <div className="relative">
                <input
                  id="login-senha"
                  name="password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className={`${campo} pr-12`}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  aria-label={showPass ? 'Esconder senha' : 'Mostrar senha'}
                  aria-pressed={showPass}
                  className="absolute right-0 top-0 flex h-11 w-11 cursor-pointer items-center justify-center rounded-[10px] text-[#5B6472] hover:text-[#14202E] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B1F3A]"
                >
                  {showPass ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            {error && (
              <div role="alert" className="rounded-[10px] border border-[#F4C7C3] bg-[#FDECEA] px-3 py-2 text-[13px] text-[#B42318]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 h-11 w-full cursor-pointer rounded-[10px] bg-[#0B1F3A] text-sm font-bold text-white transition-colors duration-150 hover:bg-[#132B4D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1F3A] disabled:cursor-wait disabled:opacity-60"
            >
              {loading ? 'Entrando…' : 'Entrar'}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs uppercase tracking-[0.2em] text-[#8FA0B8]">Namave · Taubaté/SP</p>
      </main>
    </div>
  )
}
