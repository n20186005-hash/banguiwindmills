// Bangui Windmills — minimal PWA service worker (network-first).
// Online users always get fresh content; offline users fall back to cache.
const CACHE = 'bw-cache-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.pathname === '/analytics-frame/' || url.pathname === '/analytics-consent.js' ||
      ['googletagmanager.com', 'google-analytics.com', 'analytics.google.com']
        .some(host => url.hostname === host || url.hostname.endsWith('.' + host))) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
        return response;
      })
      .catch(() => caches.match(request))
  );
});
