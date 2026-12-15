// Service worker KERNEL KOMBAT II : cache UNIQUEMENT le shell statique (HTML/JS/CSS/images du jeu).
// Jamais de cache pour /api/* et /ws (comptes, jetons, chat, duels exigent Internet) :
// réseau d'abord, échec -> page hors-ligne explicite pour ces URLs.
const CACHE = 'kk2-shell-v1';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/assets/screens/logo.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // API et WebSocket : toujours le réseau, jamais le cache
  if (url.pathname.startsWith('/api/') || url.pathname === '/ws') return;
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((hit) => {
      const fetchPromise = fetch(e.request).then((res) => {
        // on met en cache uniquement les assets statiques du même domaine (pas /api)
        if (res.ok && url.origin === self.location.origin && !url.pathname.startsWith('/api/')) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      });
      return hit || fetchPromise;
    })
  );
});
