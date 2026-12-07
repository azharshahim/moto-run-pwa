const CACHE = 'moto-run-v8';
const ASSETS = ['./', './index.html', './style.css', './game.js', './manifest.webmanifest',
  './assets/bg-jungle.jpg', './assets/bg-city.jpg', './assets/bg-desert.jpg', './assets/bg-coast.jpg', './assets/gr-jungle.jpg', './assets/gr-city.jpg', './assets/gr-desert.jpg', './assets/gr-coast.jpg', './assets/icon-192.png', './assets/icon-512.png', './assets/icon-maskable-512.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))); });
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
    if (res.ok && new URL(e.request.url).origin === location.origin) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match('./index.html'))));
});
