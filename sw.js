// Service worker aplikace Nákup – rychlé spuštění z ikony a fungování bez signálu.
// Při změně souborů aplikace zvyš číslo verze, aby se stará mezipaměť smazala.
const VERSION = "nakup-v1";
const APP_FILES = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Stránka aplikace: nejdřív síť (vždy nejnovější verze), bez signálu z mezipaměti.
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put("index.html", copy)); return res; })
        .catch(() => caches.match("index.html"))
    );
    return;
  }

  // Knihovny Firebase (adresa obsahuje verzi, nemění se): z mezipaměti, jinak stáhnout a uložit.
  if (url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/")) {
    e.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res;
      }))
    );
    return;
  }

  // Ikony a manifest: z mezipaměti, na pozadí aktualizovat.
  if (url.origin === location.origin) {
    e.respondWith(
      caches.match(req).then(hit => {
        const net = fetch(req).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res; });
        return hit || net;
      })
    );
  }
  // Vše ostatní (Firebase databáze a přihlášení) jde normálně přes síť – offline data řeší Firebase sám.
});
