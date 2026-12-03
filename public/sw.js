// S-06 (R-09): o cache guarda só arquivos estáticos (JS/CSS do build, ícones, fontes, imagens públicas).
// Páginas, dados de API e qualquer resposta com dados do usuário vão sempre para a rede
// e nunca ficam no navegador (nem depois do logout).
// Trocar CACHE_NAME apaga os caches antigos, inclusive os da versão anterior que guardavam páginas.
const CACHE_NAME = 'central-estaticos-v5';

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

// Arquivos de /_next/static/ têm hash no nome (nunca mudam): cache primeiro.
// Os demais estáticos (ícones, /brand, fontes, imagens de public/) podem ser trocados sem
// mudar o nome: stale-while-revalidate (responde do cache e atualiza em segundo plano).
function estrategia(url) {
  return url.pathname.startsWith('/_next/static/') ? 'cache-primeiro' : 'stale-while-revalidate';
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!ehEstatico(url)) return; // páginas e APIs: direto da rede, sem cache

  const guardar = (cache, res) => {
    if (res.ok && res.type === 'basic') cache.put(req, res.clone());
    return res;
  };

  if (estrategia(url) === 'cache-primeiro') {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((emCache) => emCache || fetch(req).then((res) => guardar(cache, res)))
      )
    );
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(req).then((emCache) => {
        const daRede = fetch(req).then((res) => guardar(cache, res));
        if (emCache) {
          event.waitUntil(daRede.catch(() => undefined));
          return emCache;
        }
        return daRede;
      })
    )
  );
});
