// Service Worker: hält die App-Dateien (inkl. Pyodide-Laufzeit) für den Offline-Betrieb vor.
// Alle Pfade relativ zum Ort dieser Datei – funktioniert unter "/" (PC-Server) und "/<repo>/" (GitHub Pages).
// Spielanfragen (/api/) werden nie zwischengespeichert.
const CACHE = "schafkopf-v5";
const STATIC = [
  "./", "./index.html", "./manifest.webmanifest", "./icon.svg",
  "./icon-180.png", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png",
  "./py/schafkopf_ki.json", "./py/standard.json",
  "./pyodide/pyodide.mjs", "./pyodide/pyodide.asm.mjs", "./pyodide/pyodide.asm.wasm",
  "./pyodide/python_stdlib.zip", "./pyodide/pyodide-lock.json",
  ...["E", "G", "H", "S"].map((s) => `./karten/farbe-${s}.webp`),
  ...["E", "G", "H", "S"].flatMap((s) => ["A", "10", "K", "O", "U", "9", "8", "7"].map((r) => `./karten/${s}-${r}.webp`)),
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // precache.json listet die gebauten Skripte/Stile (Dateinamen mit Hash), erzeugt beim Build.
    const built = await fetch("./precache.json").then((r) => (r.ok ? r.json() : [])).catch(() => []);
    await cache.addAll([...STATIC, ...built.map((f) => `./${f}`)]);
  })());
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin || url.pathname.includes("/api/")) {
    return;
  }
  // Erst Netz, bei Fehler Cache – so kommen Updates an, offline geht es trotzdem.
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          void caches.open(CACHE).then((c) => c.put(event.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true })
        .then((hit) => hit ?? caches.match(new URL("./index.html", self.location.href)))),
  );
});
