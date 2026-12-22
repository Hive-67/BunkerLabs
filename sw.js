// Sert les pages téléchargées même sans internet.
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (u.pathname.startsWith("/img/")) {
    e.respondWith(
      caches.open("km-pages-v1").then(async (cache) => {
        const hit = await cache.match(e.request);
        if (hit) return hit;
        const r = await fetch(e.request);
        return r;
      })
    );
  }
});
