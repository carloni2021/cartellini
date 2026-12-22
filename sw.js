// Service worker minimo: rende la pagina installabile e la apre anche senza rete.
// Strategia "prima la rete": online prendi sempre l'ultima versione, offline usa la copia salvata.
// La dettatura vocale, invece, richiede comunque internet.
var CACHE = 'cartellini-v10';
var FILES = ['./', 'index.html', 'style.css', 'app.js', 'parse.js', 'ordini.html', 'ordini.js', 'testo.html', 'testo.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }));
  self.clients.claim();
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then(function (res) {
      var copia = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copia); });
      return res;
    }).catch(function () {
      return caches.match(e.request, { ignoreSearch: true });
    })
  );
});
