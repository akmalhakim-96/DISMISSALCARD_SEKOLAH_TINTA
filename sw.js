/* Service worker: membolehkan portal & Kad Digital dibuka walaupun tiada internet.
   Strategi: rangkaian dahulu, jika gagal guna salinan simpanan.
   Panggilan ke Apps Script (domain lain) tidak disentuh. */
const CACHE = "dc-v22";
const CORE = ["./", "index.html", "assets/i18n.js", "assets/qrcode.js", "assets/logo.png", "assets/hero-bg.webp",
              "assets/icon-192.png", "assets/icon-512.png", "assets/apple-touch-icon.png", "assets/favicon.png",
              "assets/OpenSans-Bold.woff", "manifest.webmanifest"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.endsWith("/admin.html")) return;
  if (url.pathname.endsWith(".mp4")) return;   // video panduan: terus dari rangkaian (sokong Range)
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok && res.type === "basic"){ const cp = res.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === "navigate" ? caches.match(url.pathname.indexOf("/guru/") >= 0 ? "guru/index.html" : "index.html") : undefined)))
  );
});
