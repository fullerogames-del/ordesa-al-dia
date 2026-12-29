// Permite abrir la app sin cobertura. data.json no pasa por aquí:
// la página guarda su propia copia y avisa cuando no hay conexión.
const C = 'ordesa-v1';
const LEAF = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.';
const FONTS = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Barlow:wght@400;600;700&display=swap';
const KEEP = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'tile.openstreetmap.org'];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(C);
  await c.add(new Request('./', {cache: 'reload'}));
  await Promise.allSettled(['manifest.webmanifest', 'icon-180.png', LEAF + 'css', LEAF + 'js'].map(u => c.add(u)));
  try {
    const r = await fetch(FONTS), css = await r.clone().text();
    await c.put(FONTS, r);
    await Promise.allSettled([...css.matchAll(/url\((https:[^)]+)\)/g)].map(m => c.add(m[1])));
  } catch (err) {}
  self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('ordesa-') && k !== C) await caches.delete(k);
  await self.clients.claim();
})()));

// Página: primero la red; si falla o tarda más de 5 segundos, la copia guardada
async function page(e) {
  const c = await caches.open(C);
  const net = fetch(e.request).then(async r => { if (r.ok) await c.put('./', r.clone()); return r; });
  e.waitUntil(net.catch(() => {}));
  const wait = new Promise((_, no) => setTimeout(no, 5000));
  try { return await Promise.race([net, wait]); }
  catch (err) { return (await c.match('./')) || net; }
}

// Letras, mapa y sus imágenes: la copia guardada si existe
async function stored(req) {
  const c = await caches.open(C), hit = await c.match(req.url);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) c.put(req.url, r.clone()).catch(() => {});
  return r;
}

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate') e.respondWith(page(e));
  else if (KEEP.includes(u.hostname) || (u.origin === location.origin && /\.(png|webmanifest)$/.test(u.pathname))) e.respondWith(stored(r));
});
