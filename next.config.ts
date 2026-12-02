import type { NextConfig } from "next";
import { redirectsNext } from "./src/lib/rotas";

const securityHeaders = [
  { key: 'X-Frame-Options',          value: 'DENY' },
  { key: 'X-Content-Type-Options',   value: 'nosniff' },
  { key: 'Referrer-Policy',          value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy',       value: 'camera=(), microphone=(), geolocation=()' },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://*.mlstatic.com https://*.mercadolibre.com https://*.mercadolivre.com.br",
      "font-src 'self'",
      "connect-src 'self' https://economia.awesomeapi.com.br https://api.mercadolibre.com https://*.supabase.co",
      "frame-ancestors 'none'",
    ].join('; '),
  },
]

const emDesenvolvimento = process.env.NODE_ENV === 'development'
const ORIGENS_TUNEL_DEV = ['*.trycloudflare.com']

const nextConfig: NextConfig = {
  serverExternalPackages: ['pdf-parse', 'xlsx', 'better-sqlite3', 'pdfjs-dist'],
  // V-09: URLs antigas → URLs novas da Central do Importador, sempre 307
  // (permanent: false), geradas de src/lib/rotas.ts. A query string é preservada.
  async redirects() {
    return redirectsNext()
  },
  async headers() {
    return [{ source: '/(.*)', headers: securityHeaders }]
  },
  // S-07 (R-12): origens extras do túnel de desenvolvimento só valem em `next dev`.
  // Em produção, server actions só aceitam a própria origem.
  ...(emDesenvolvimento
    ? {
        allowedDevOrigins: ORIGENS_TUNEL_DEV,
        experimental: { serverActions: { allowedOrigins: ORIGENS_TUNEL_DEV } },
      }
    : {}),
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.mlstatic.com' },
      { protocol: 'https', hostname: '**.mercadolibre.com' },
      { protocol: 'https', hostname: '**.mercadolivre.com.br' },
    ],
  },
};

export default nextConfig;
