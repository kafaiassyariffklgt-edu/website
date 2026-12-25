/* sw.js - service worker asas KAFAI As-Syariff.
   Shell di-cache; API dan media tidak pernah di-cache.
   Data awam (/data/) dan aset Papan (js/papan.js, css/papan.css) guna
   network-first supaya kemas kini program dan ciri Papan terus kelihatan.
   Naikkan VERSI apabila shell berubah. */

const VERSI = 'kafai-v2';
const SHELL = [
  './index.html',
  './css/style.css',
  './js/main.js',
  './assets/img/pwa/papan-192.png',
  './assets/img/pwa/papan-512.png',
];

/** Laluan yang mesti cuba rangkaian dahulu, cache sebagai sandaran luar talian. */
function networkFirst(url) {
  const p = url.pathname;
  return p.includes('/data/') || p.endsWith('/js/papan.js') || p.endsWith('/css/papan.css');
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSI)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSI).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.includes('/api/') || url.pathname.includes('/media/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSI).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches
            .match(req, { ignoreSearch: true })
            .then((cached) => cached || caches.match('./index.html'))
            .then((cached) => cached || Response.error())
        )
    );
    return;
  }

  if (networkFirst(url)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSI).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.match(req, { ignoreSearch: true }).then((cached) => cached || Response.error())
        )
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSI).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached || Response.error());
      return cached || network;
    })
  );
});
