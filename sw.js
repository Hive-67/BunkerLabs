/* Service worker : coquille de l'appli en cache, chapitres téléchargés en IndexedDB. */
var CACHE = 'lecteur-manga-v4';
var COQUILLE = [
  './', 'index.html', 'css/app.css', 'js/api.js', 'js/stockage.js',
  'js/lecteur.js', 'js/app.js', 'manifest.webmanifest', 'icone.svg'
];
self.addEventListener('install', function (ev) {
  ev.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(COQUILLE); })
    .then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (ev) {
  ev.waitUntil(caches.keys().then(function (cles) {
    return Promise.all(cles.filter(function (c) { return c !== CACHE; })
      .map(function (c) { return caches.delete(c); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (ev) {
  var url = new URL(ev.request.url);
  if (ev.request.method !== 'GET') return;
  /* Le relais MangaDex n'est jamais servi depuis le cache du service worker :
     les réponses API sont mises en cache côté appli, les pages téléchargées en IndexedDB. */
  if (url.pathname.indexOf('/.netlify/functions/') !== -1) return;
  if (url.origin !== self.location.origin) return;
  ev.respondWith(
    caches.match(ev.request).then(function (enCache) {
      var reseau = fetch(ev.request).then(function (rep) {
        if (rep.ok) {
          var copie = rep.clone();
          caches.open(CACHE).then(function (c) { c.put(ev.request, copie); });
        }
        return rep;
      }).catch(function () { return enCache; });
      return enCache || reseau;
    })
  );
});
