export default function LoadingCentral() {
  return (
    <div role="status" aria-live="polite" className="grid min-h-[60dvh] place-items-center">
      <div className="mx-4 grid w-full max-w-sm justify-items-center gap-4 rounded-3xl bg-marinho p-8 text-center text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="Central do Importador" className="w-44" src="/brand/logo-horizontal-escuro.svg" />
        <p className="text-2xl font-bold">Bem-vindo</p>
        <p className="text-sm text-slate-300">Carregando sua operação…</p>
        <span aria-hidden="true" className="size-6 rounded-full border-2 border-white/20 border-t-ouro motion-safe:animate-spin" />
      </div>
    </div>
  )
}
