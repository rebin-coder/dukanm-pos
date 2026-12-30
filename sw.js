// service worker: فایلەکانی ئەپەکە هەڵدەگرێت تا بەبێ ئینتەرنێتیش کار بکات
var CACHE_NAME = 'dukanm-v1';
var APP_FILES = [
  './',
  './index.html',
  './css/style.css',
  './js/i18n.js',
  './js/store.js',
  './js/brain.js',
  './js/app.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// لە کاتی دامەزراندندا هەموو فایلەکان دەخاتە ناو کاشەوە
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) { return cache.addAll(APP_FILES); })
  );
  self.skipWaiting();
});

// کاشە کۆنەکان دەسڕێتەوە کاتێک وەشانێکی نوێ دێت
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE_NAME ? null : caches.delete(key);
      }));
    })
  );
  self.clients.claim();
});

// سەرەتا لە کاشەوە وەڵام دەداتەوە (ئۆفلاین)، ئەگەر نەبوو لە ئینتەرنێتەوە
self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      return cached || fetch(event.request);
    })
  );
});
