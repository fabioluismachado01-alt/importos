// S-06 (R-09): o cache guarda só arquivos estáticos (JS/CSS do build, ícones, fontes, imagens públicas).
// Páginas, dados de API e qualquer resposta com dados do usuário vão sempre para a rede
// e nunca ficam no navegador (nem depois do logout).
// Trocar CACHE_NAME apaga os caches antigos, inclusive os da versão anterior que guardavam páginas.
const CACHE_NAME = 'central-estaticos-v4';

function ehEstatico(url) {
  if (url.pathname.startsWith('/_next/static/')) return true;
  if (url.pathname.startsWith('/brand/')) return true;
  return /\.(?:png|jpg|jpeg|svg|webp|ico|woff2?|ttf|otf)$/i.test(url.pathname)
    && !url.pathname.startsWith('/api/')
    && !url.pathname.startsWith('/_next/image');
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!ehEstatico(url)) return; // páginas e APIs: direto da rede, sem cache

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req).then((emCache) => {
        if (emCache) return emCache;
        return fetch(req).then((res) => {
          if (res.ok && res.type === 'basic') cache.put(req, res.clone());
          return res;
        });
      })
    )
  );
});
