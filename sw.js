// Primero la red (así llegan las actualizaciones); sin conexión, la copia guardada.
const CACHE = "futbol5-v2";
const ARCHIVOS = ["./", "index.html", "app.js", "manifest.webmanifest", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())));
// Solo borra cachés viejas de esta app, no las de otras del mismo usuario de GitHub
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(
  ks.filter(k => k.startsWith("futbol5-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copia))); }
    return r;
  }).catch(() => caches.match(e.request)));
});
