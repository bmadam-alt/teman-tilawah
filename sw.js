/* Service worker Teman Tilawah: membuat aplikasi bisa dibuka tanpa internet.
   Halaman mushaf yang pernah dibuka (data dan fonnya) ikut tersimpan, jadi bisa dibaca lagi saat offline. */
const SHELL = 'tilawah-shell-v2';     // naikkan versinya bila daftar ASSETS berubah
const DATA = 'tilawah-data-v1';       // tata letak halaman dari api.quran.com (tidak berubah)
const FONT = 'tilawah-fonts-v1';      // fon antarmuka dan fon halaman mushaf
const ASSETS = ['./', 'index.html', 'manifest.json', 'sampul.webp', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png'];

self.addEventListener('install', e => {
  e.waitUntil((async () => { await (await caches.open(SHELL)).addAll(ASSETS); await self.skipWaiting(); })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('tilawah-shell-') && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin) e.respondWith(shell(req));
  else if (u.hostname === 'api.quran.com') e.respondWith(cacheFirst(req, DATA));
  else if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com' || u.hostname === 'quran.com') e.respondWith(cacheFirst(req, FONT));
  // Suara (everyayah.com) tidak disimpan: selalu dari internet.
});
// Berkas aplikasi: jaringan dulu (agar pembaruan langsung sampai), cache bila offline atau lambat.
async function shell(req) {
  const c = await caches.open(SHELL);
  try {
    const r = await Promise.race([fetch(req), new Promise((_, no) => setTimeout(() => no(new Error('lambat')), 4000))]);
    if (r.ok) { c.put(req, r.clone()); if (req.mode === 'navigate') c.put('index.html', r.clone()); }
    return r;
  } catch (err) {
    return (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' && await c.match('index.html')) || Response.error();
  }
}
async function cacheFirst(req, name) {
  const c = await caches.open(name), hit = await c.match(req.url);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) c.put(req.url, r.clone());
  return r;
}
