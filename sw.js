const CACHE_NAME = 'apnm2027-v52';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/favicon.png',
  './assets/logo_apnm2027.png',
  './assets/apnm2027_poster.webp'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fast startup: Stale-While-Revalidate for HTML, Cache-First for static assets
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  const isDoc =
    event.request.mode === 'navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('/');

  if (isDoc) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = (await cache.match(event.request)) || (await cache.match('./index.html'));
        const networkPromise = fetch(event.request, { cache: 'no-cache' })
          .then((res) => {
            if (res && res.status === 200 && res.type === 'basic') {
              cache.put(event.request, res.clone());
              cache.put('./index.html', res.clone());
            }
            return res;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }
        const fresh = await networkPromise;
        return fresh || caches.match('./index.html');
      })
    );
    return;
  }

  // Static assets: Cache-First with network fallback & background cache fill
  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(event.request);
      if (cached) return cached;
      try {
        const res = await fetch(event.request);
        if (res && res.status === 200 && res.type === 'basic') {
          cache.put(event.request, res.clone());
        }
        return res;
      } catch {
        return new Response('', { status: 504 });
      }
    })
  );
});
