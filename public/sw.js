// KERNEL KOMBAT II : hors-ligne pour le shell uniquement. Comptes et duels restent en ligne.
const CACHE_PREFIX = 'kk2-shell-';
const CACHE = CACHE_PREFIX + 'v2';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/assets/screens/logo.png'];

self.addEventListener('install', (event) => {
  const requests = SHELL.map((path) => new Request(new URL(path, self.location.origin), { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // Liste blanche publique : aucun compte, chat, WebSocket ni endpoint dynamique caché.
  const path = url.pathname;
  const isShell = path === '/' || path === '/index.html';
  const isPublic = isShell || path === '/manifest.webmanifest' || path === '/mentions-legales.html'
    || path.startsWith('/assets/');
  if (!isPublic || request.headers.has('authorization') || request.headers.has('range')) return;

  // Seuls les bundles dont le nom contient le hash peuvent être servis du cache d'abord.
  // Les cartes et sprites à chemin stable doivent être vérifiés au réseau à chaque ouverture.
  const immutable = /^\/assets\/[\w.-]+-[\w-]{8,}\.(js|css)$/.test(path);
  const state = (async () => {
    const cache = await caches.open(CACHE).catch(() => undefined);
    const match = (key) => cache?.match(key).catch(() => undefined);
    if (immutable) {
      const hit = await match(request);
      if (hit) return { response: hit };
    }
    try {
      const response = await fetch(request, immutable ? undefined : { cache: 'no-cache' });
      const cacheControl = response.headers.get('cache-control') || '';
      const canCache = response.status === 200 && !response.redirected
        && !/\b(no-store|private)\b/i.test(cacheControl)
        && (!response.url || new URL(response.url).origin === self.location.origin);
      return { response, cache: canCache ? cache : undefined };
    } catch {
      const hit = await match(request) || (isShell ? await match(new URL('/', self.location.origin).href) : undefined);
      return { response: hit || new Response('Réseau indisponible.', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      }) };
    }
  })();
  event.waitUntil(state.then(({ response, cache }) => cache?.put(request, response.clone())).catch(() => {}));
  event.respondWith(state.then(({ response }) => response));
});
