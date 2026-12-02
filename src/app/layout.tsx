import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Central do Importador",
    template: "%s · Central do Importador",
  },
  description: "Sua operação, do contêiner ao lucro.",
  applicationName: "Central do Importador",
  manifest: "/manifest.json",
  // V-13: logotipo B (a rota), arquivos em public/brand/ (MARCA.md, seção 1)
  icons: {
    icon: [
      { url: "/brand/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: [{ url: "/brand/apple-touch-icon.png", sizes: "180x180" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Central",
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <meta name="theme-color" content="#0B1F3A" />
        {/* V-14: antes da pintura, diz se a tela Bem-vindo já apareceu nesta sessão */}
        <script dangerouslySetInnerHTML={{
          __html: `try{if(sessionStorage.getItem('ci_bemvindo'))document.documentElement.dataset.bemvindo='visto'}catch(e){}`
        }} />
      </head>
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <script dangerouslySetInnerHTML={{
          __html: `if ('serviceWorker' in navigator) { window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js')); }`
        }} />
      </body>
    </html>
  );
}
