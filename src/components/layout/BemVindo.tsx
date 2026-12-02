'use client'

// V-14: tela de carregamento "Bem-vindo" (Carregamento.dc.html + MARCA.md, seção 6).
// É o fallback do loading.tsx do grupo (app):
// - na abertura do app (1ª vez na sessão do navegador) cobre a tela inteira;
// - nas trocas de tela seguintes vira só um esqueleto discreto dentro do conteúdo.
// A escolha é feita por CSS com html[data-bemvindo="visto"], marcado por um script
// no <head> (layout raiz) antes da pintura: sem piscar a tela grande à toa.
// Não há contador falso: só mostramos o que de fato já aconteceu (a sessão foi
// conferida pelo layout) e o que está acontecendo (a tela sendo aberta).
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { localizar } from '@/lib/rotas'
import { saudacao } from '@/lib/saudacao'
import { useSessaoCliente } from './SessaoCliente'

export const CHAVE_SESSAO = 'ci_bemvindo'
const CHAVE_DIA = 'ci_bemvindo_dia'

const ROTA = 'M150 330 C 420 60, 980 60, 1290 300'

function Splash() {
  const pathname = usePathname()
  const { primeiroNome } = useSessaoCliente()
  const [texto, setTexto] = useState<string | null>(null)
  const tela = localizar(pathname).item?.label

  useEffect(() => {
    try {
      sessionStorage.setItem(CHAVE_SESSAO, '1')
      const r = saudacao(new Date(), localStorage.getItem(CHAVE_DIA), primeiroNome)
      localStorage.setItem(CHAVE_DIA, r.dia)
      setTexto(r.texto)
    } catch {
      setTexto(saudacao(new Date(), null, primeiroNome).texto)
    }
    // Ao sair (a tela pedida terminou de carregar), as próximas trocas usam o esqueleto.
    return () => { document.documentElement.dataset.bemvindo = 'visto' }
  }, [primeiroNome])

  return (
    <div className="ci-bemvindo fixed inset-0 z-[90] overflow-hidden bg-[#061428] text-white">
      <svg
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <pattern id="ci-pontos" width="28" height="28" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.2" fill="#1C3558" />
          </pattern>
        </defs>
        <rect width="1440" height="900" fill="url(#ci-pontos)" />
        <path d="M-40 160 C 400 40, 1000 20, 1480 -40" fill="none" stroke="#2F6FB5" strokeWidth="1.5" opacity=".55" />
        <path d="M-40 860 C 500 760, 1000 700, 1480 560" fill="none" stroke="#C9A227" strokeWidth="2" opacity=".7" />
        <path d={ROTA} fill="none" stroke="#FFFFFF" strokeWidth="1" strokeDasharray="3 9" opacity=".25" />
        <path className="ci-rota" d={ROTA} fill="none" stroke="#C9A227" strokeWidth="2" pathLength={1} />
        <circle className="ci-porto" cx="150" cy="330" r="6" fill="#C9A227" />
        <circle className="ci-porto" cx="1290" cy="300" r="6" fill="#C9A227" />
        <text x="150" y="362" textAnchor="middle" fontFamily="var(--font-jetbrains), monospace" fontSize="12" fill="#8FA0B8">ORIGEM</text>
        <text x="1290" y="332" textAnchor="middle" fontFamily="var(--font-jetbrains), monospace" fontSize="12" fill="#8FA0B8">SANTOS</text>
        <rect className="ci-navio" x="-9" y="-6" width="18" height="12" rx="2" fill="#FFFFFF" style={{ offsetPath: `path('${ROTA}')` }} />
      </svg>

      <div className="relative flex h-full flex-col items-center justify-center gap-4 px-6 pt-16 text-center">
        <div className="ci-sobe" style={{ animationDelay: '0ms' }}>
          <Image src="/brand/logo-horizontal-escuro.svg" alt="Central do Importador" width={264} height={64} priority />
        </div>
        <h1
          className="ci-sobe min-h-[1.2em] text-balance text-[clamp(30px,5vw,52px)] font-extrabold leading-tight tracking-[-0.01em]"
          style={{ animationDelay: '60ms' }}
        >
          {texto ?? ' '}
        </h1>
        <p className="ci-sobe text-base text-[#B9C6D8] md:text-lg" style={{ animationDelay: '120ms' }}>
          Sua operação, do contêiner ao lucro.
        </p>

        <div className="ci-sobe mt-6 flex w-full max-w-[460px] flex-col gap-2.5 text-left" style={{ animationDelay: '180ms' }}>
          <div className="relative h-1 overflow-hidden rounded bg-[#132B4D]" aria-hidden="true">
            <div className="ci-varredura absolute inset-y-0 left-0 w-1/3 rounded bg-[#C9A227]" />
          </div>
          <ul className="flex flex-col gap-1 font-mono text-[13px]">
            <li className="text-[#8FA0B8]">
              <span className="text-[#5FD39A]" aria-hidden="true">✓ </span>Conectado com segurança
            </li>
            <li role="status" aria-live="polite" className="text-[#B9C6D8]">
              {tela ? `Abrindo ${tela}…` : 'Abrindo a Central…'}
            </li>
          </ul>
        </div>
      </div>

      <p className="absolute inset-x-0 bottom-7 text-center text-xs uppercase tracking-[0.2em] text-[#8FA0B8] pb-[env(safe-area-inset-bottom)]">
        Namave · Taubaté/SP
      </p>
    </div>
  )
}

/** Esqueleto das trocas de tela (sem animação de entrada; pulso some com movimento reduzido). */
function Esqueleto() {
  return (
    <div className="ci-esqueleto mx-auto w-full max-w-[1240px] space-y-5" aria-busy="true">
      <span role="status" className="sr-only">Carregando…</span>
      <div className="h-8 w-64 rounded-lg bg-[#EFE9DA] motion-safe:animate-pulse" />
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-[14px] border border-[#E7E1D2] bg-white p-4">
            <div className="h-3 w-24 rounded bg-[#EFE9DA] motion-safe:animate-pulse" />
            <div className="mt-4 h-6 w-32 rounded bg-[#EFE9DA] motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
      <div className="h-72 rounded-2xl border border-[#E7E1D2] bg-white" />
    </div>
  )
}

export function CarregandoCentral() {
  return (
    <>
      <Splash />
      <Esqueleto />
    </>
  )
}
