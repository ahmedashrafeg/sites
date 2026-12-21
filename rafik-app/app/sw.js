var CACHE = 'rafik-v1';
var ASSETS = ['./', 'index.html', 'style.css', 'app.js', 'rafik.svg', 'fonts/Cairo.ttf', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var url = e.request.url;
  if (url.indexOf('generativelanguage.googleapis.com') >= 0) return;
  e.respondWith(caches.match(e.request).then(function (r) { return r || fetch(e.request); }));
});
