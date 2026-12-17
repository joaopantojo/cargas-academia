// Guarda o app no celular para abrir sem internet.
// Estratégia: abre NA HORA com a cópia guardada e busca a versão nova
// em segundo plano. Quando sai uma versão nova deste arquivo, o app
// baixa tudo de novo (sem usar cache do navegador) e se recarrega sozinho.
// Ao mudar algum arquivo do app, aumente o número da versão abaixo
// (e a constante VERSION no index.html).
const CACHE = 'cargas-v5';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(FILES.map((f) =>
        fetch(new Request(f, { cache: 'reload' })).then((res) => {
          if (!res.ok) throw new Error(f + ' ' + res.status);
          return c.put(f, res);
        })
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const isPage = req.mode === 'navigate';
    const key = isPage ? './' : req;
    const cached = await cache.match(key, { ignoreSearch: true });

    const update = fetch(isPage ? new Request('./', { cache: 'no-cache' }) : new Request(req, { cache: 'no-cache' }))
      .then((res) => {
        if (res && res.ok) cache.put(key, res.clone());
        return res;
      })
      .catch(() => null);

    if (cached) {
      e.waitUntil(update);
      return cached;
    }
    const fresh = await update;
    return fresh || new Response('Sem conexão', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  })());
});
