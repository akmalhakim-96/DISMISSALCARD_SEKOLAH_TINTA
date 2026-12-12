/* Service worker: membolehkan portal & Kad Digital dibuka walaupun tiada internet.
   Strategi: rangkaian dahulu, jika gagal guna salinan simpanan.
   Panggilan ke Apps Script (domain lain) tidak disentuh. */
const CACHE = "dc-v30";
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

/* ---------- Notifikasi waktu balik (Web Push) ----------
   Push tanpa kandungan: tanya Apps Script mesej untuk phone ini. Jika gagal, papar mesej umum. */
const API = new URL(self.location.href).searchParams.get("api") || "";
const UMUM = { tajuk: "🚗 Waktu balik — sediakan Kad Digital", isi: "Sediakan Kad Digital atau letakkan Dismissal Card di dashboard kereta. Tekan untuk buka kad.", tag: "balik", url: "./?show=1" };
function mesejPush(e){
  if (e.data){ try { const d = e.data.json(); return Promise.resolve(d.notis || [d]); } catch (x){} }
  if (!API) return Promise.resolve([]);
  return new Promise(r => setTimeout(r, Math.random() * 2000))
    .then(() => self.registration.pushManager.getSubscription())
    .then(sub => !sub ? [] : fetch(API + (API.indexOf("?") >= 0 ? "&" : "?") + "action=notis&e=" + encodeURIComponent(sub.endpoint), { cache: "no-store" })
      .then(r => r.json()).then(j => j.notis || []))
    .catch(() => []);
}
self.addEventListener("push", e => {
  e.waitUntil(mesejPush(e).then(list => {
    if (!list.length) list = [UMUM];
    return Promise.all(list.map(n => self.registration.showNotification(n.tajuk || UMUM.tajuk, {
      body: n.isi || UMUM.isi, tag: n.tag || UMUM.tag, renotify: true, requireInteraction: true,
      icon: "assets/icon-192.png", badge: "assets/icon-192.png", vibrate: [300, 120, 300],
      data: { url: n.url || UMUM.url }
    })));
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./?show=1", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs){
      if (c.url.indexOf(self.registration.scope) === 0 && "focus" in c)
        return c.focus().then(w => (w && w.navigate) ? w.navigate(url).catch(() => {}) : null);
    }
    return self.clients.openWindow(url);
  }));
});
