// Network-first: altijd de nieuwste versie als er internet is, anders de opgeslagen versie.
const CACHE = "croupier-v27";
const FILES = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./css/app.css", "./js/app.js", "./js/store.js", "./js/content.js", "./js/game.js", "./js/quiz.js", "./js/ui.js", "./js/fx.js", "./js/roulette.js", "./js/blank.js", "./js/payout.js", "./js/picture.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

// Alleen eigen oude caches opruimen: de rekenapp draait op hetzelfde domein.
self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith("croupier-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request, { cache: "no-store" })
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(e.request, { ignoreSearch: true })
          .then(r => r || caches.match("./index.html"))
      )
  );
});
