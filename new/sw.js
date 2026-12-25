// Запуск без интернета: страница, Firebase, шрифты и картинки берутся из памяти телефона
const V = "53f036e310", CORE = "core-" + V, IMG = "img-1", HOME = new URL("./", self.location).href;
const CDN = ["app", "auth", "firestore"].map(m => `https://www.gstatic.com/firebasejs/10.12.5/firebase-${m}.js`);
const FONTS = "https://fonts.googleapis.com/css2?family=Sofia+Sans+Extra+Condensed:wght@700;800&family=Sofia+Sans:wght@400;600;700&display=swap", XLSX = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";

async function put(c, url, from = url) {
  const r = await fetch(from, { mode: "cors", credentials: "omit", cache: from === url ? "default" : "reload" });
  if (!r.ok) throw new Error(`${r.status} ${from}`);
  await c.put(url, r.clone()); return r;
}
async function fonts(c) {
  const css = await (await put(c, FONTS)).text(), need = [];
  for (const m of css.matchAll(/\/\* (cyrillic|latin) \*\/[^}]*?url\(([^)]+)\)/g)) need.push(m[2]);
  await Promise.all([...new Set(need)].map(u => put(c, u)));
}
self.addEventListener("install", e => e.waitUntil((async () => {
  const c = await caches.open(CORE);
  // без страницы и Firebase запуска не будет: если не скачались, остаётся прошлая рабочая версия
  await Promise.all([put(c, HOME, HOME + "?v=" + V), ...CDN.map(u => put(c, u))]);
  await Promise.allSettled([fonts(c), put(c, XLSX), ...["manifest.webmanifest", "gorilla-orange-2.jpg", "icon-192.png", "icon-180.png"].map(u => put(c, HOME + u))]);
  await self.skipWaiting();
})()));
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("core-") && k !== CORE) await caches.delete(k);
  await self.clients.claim();
})()));
const isImg = u => /\.(jpe?g|png|webp|svg|gif)$/i.test(decodeURIComponent(new URL(u).pathname));
async function image(url) {
  const c = await caches.open(IMG), hit = await c.match(url); if (hit) return hit;
  try { return await put(c, url); } catch { return fetch(url, { mode: "no-cors" }); }
}
self.addEventListener("fetch", e => {
  const q = e.request; if (q.method !== "GET") return;
  if (q.mode === "navigate") { e.respondWith((async () => (await (await caches.open(CORE)).match(HOME)) || fetch(q))()); return; }
  if (q.destination === "image" && isImg(q.url) && !q.url.startsWith(HOME)) { e.respondWith(image(q.url)); return; }
  if (CDN.includes(q.url) || q.url === XLSX || q.url.startsWith("https://fonts.g") || q.url.startsWith(HOME)) e.respondWith((async () => {
    const c = await caches.open(CORE), hit = await c.match(q.url); return hit || fetch(q);
  })());
});
// приложение присылает картинки программы, чтобы они были и в зале без сети
self.addEventListener("message", e => {
  if (e.data?.imgs) e.waitUntil(Promise.allSettled(e.data.imgs.filter(isImg).map(async u => { const c = await caches.open(IMG); if (!await c.match(u)) await put(c, u); })));
});
