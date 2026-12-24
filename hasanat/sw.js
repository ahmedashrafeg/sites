/* تخزين كل ملفات التطبيق للعمل بدون إنترنت */
var CACHE = 'hasanat-v10';
var FILES = [
  './', './index.html', './css/app.css',
  './js/hijri-data.js', './js/hijri.js', './js/prayer.js', './js/data.js', './js/app.js',
  './manifest.webmanifest', './download.html', './img/icon-192.png', './img/icon-512.png',
  './fonts/Cairo.ttf', './fonts/Amiri-Regular.ttf', './fonts/Amiri-Bold.ttf',
  './audio/adhan-fakhry.mp3', './audio/adhan-aaqib.mp3', './audio/adhan-hassan.mp3'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(function (hit) {
    return hit || fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      return res;
    }).catch(function () { return caches.match('./index.html'); });
  }));
});
