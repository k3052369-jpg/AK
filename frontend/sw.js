// Auto Part - Service Worker for PWA / Offline support
const CACHE_NAME = 'autopart-v40';
const ASSETS = [
  './index.html',
  './css/style.css',
  './js/vendor/xlsx.full.min.js',
  './js/app.js',
  './js/sales.js',
  './js/pos.js',
  './js/pos-launcher.js',
  './js/pos-sell.js',
  './js/excel.js',
  './js/recovery.js',
  './js/rezz-ai.js',
  './js/qr.js',
  './js/i18n.js',
  './img/products/air-filter.svg',
  './img/products/brake-pad.svg',
  './img/products/spark-plug.svg',
  './img/products/battery.svg',
  './img/products/motor-oil.svg',
  './manifest.json'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS))
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || event.request.url.includes('/api/')) {
    return;
  }
  const isNav = event.request.mode === 'navigate' || event.request.url.endsWith('.html') || event.request.url.endsWith('/');
  const fetchReq = isNav ? new Request(event.request, { cache: 'no-store' }) : event.request;
  event.respondWith(
    fetch(fetchReq)
      .then(response => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
