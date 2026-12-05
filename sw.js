const CACHE_NAME = 'bentoscroll-v11';
const MAP_CACHE = 'bentoscroll-osm-tiles-v1';
const IMG_CACHE = 'bentoscroll-wiki-img-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './css/style.css',
  './data/pack.json',
  './assets/cards/pale_blue_dot.webp',
  './assets/cards/bioluminescence.webp',
  './assets/cards/kigumi_joinery.webp',
  './assets/cards/antikythera.webp',
  './assets/cards/snowflake_macro.webp',
  './assets/cards/kintsugi_bowl.webp',
  './assets/cards/mycelium_forest.webp',
  './assets/cards/euv_lithography.webp',
  './assets/cards/perception_clock.webp',
  './assets/cards/saturn_hexagon.webp',
  './assets/cards/pantheon_oculus.webp',
  './assets/cards/token_vectors.webp',
  './js/db.js',
  './js/games.js',
  './js/scanner.js',
  './js/fog.js',
  './js/lab.js',
  './js/vault.js',
  './js/app.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== MAP_CACHE && k !== IMG_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = e.request.url;

  if (url.includes('tile.openstreetmap.org')) {
    e.respondWith(
      caches.open(MAP_CACHE).then((cache) =>
        cache.match(e.request).then((cached) => {
          if (cached) return cached;
          return fetch(e.request).then((res) => {
            if (res.ok) cache.put(e.request, res.clone());
            return res;
          });
        })
      )
    );
    return;
  }

  if (url.includes('upload.wikimedia.org')) {
    e.respondWith(
      caches.open(IMG_CACHE).then((cache) =>
        cache.match(e.request).then((cached) => {
          if (cached) return cached;
          return fetch(e.request).then((res) => {
            if (res.ok) cache.put(e.request, res.clone());
            return res;
          });
        })
      )
    );
    return;
  }

  if (!url.startsWith(self.location.origin)) {
    return;
  }

  // Static card images stay cache-first for instant zero-latency rendering
  if (url.includes('/assets/cards/')) {
    e.respondWith(
      caches.match(e.request).then((cached) => cached || fetch(e.request))
    );
    return;
  }

  // App-shell files use network-first with offline cache fallback so updates apply immediately
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
