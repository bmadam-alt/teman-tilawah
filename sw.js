/* Service worker Teman Tilawah: membuat aplikasi bisa dibuka tanpa internet.
   Halaman mushaf yang pernah dibuka (data dan fonnya) ikut tersimpan, jadi bisa dibaca lagi saat offline. */
const SHELL = 'tilawah-shell-v4';     // naikkan versinya bila daftar ASSETS berubah
const DATA = 'tilawah-data-v1';       // tata letak halaman dari api.quran.com (tidak berubah)
const FONT = 'tilawah-fonts-v1';      // fon halaman mushaf
const ASSETS = ['./', 'index.html', 'manifest.json', 'sampul.webp', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png',
  // fon antarmuka disimpan bersama aplikasi; teks pencarian Arab (data/) ikut tersimpan saat pertama dipakai
  'fonts/fonts.css', 'fonts/AmiriQuran-arabic.woff2', 'fonts/AmiriQuran-latin.woff2', 'fonts/ElMessiri-arabic.woff2', 'fonts/ElMessiri-latin.woff2', 'fonts/ElMessiri-latin-ext.woff2'];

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
  else if (u.hostname === 'api.quran.com') e.respondWith(weekly(req, DATA));
  else if (u.hostname === 'quran.com') e.respondWith(cacheFirst(req, FONT));   // fon halaman mushaf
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
// Data dari api.quran.com: salinan diberi cap waktu. Yang berumur kurang dari 7 hari dipakai langsung; yang lebih tua
// diunduh ulang dulu (ketentuan Quran Foundation membatasi penyimpanan 1 minggu). Bila jaringan gagal, salinan lama dipakai.
const WEEK = 7 * 864e5;
async function weekly(req, name) {
  const c = await caches.open(name), hit = await c.match(req.url);
  if (hit && Date.now() - (+hit.headers.get('x-disimpan') || 0) < WEEK) return hit;
  try {
    const r = await fetch(req);
    if (!r.ok) return hit || r;
    const h = new Headers(r.headers); h.set('x-disimpan', String(Date.now()));
    await c.put(req.url, new Response(await r.clone().blob(), { status: r.status, statusText: r.statusText, headers: h }));
    return r;
  } catch (err) { if (hit) return hit; throw err; }
}
async function cacheFirst(req, name) {
  const c = await caches.open(name), hit = await c.match(req.url);
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok) c.put(req.url, r.clone());
  return r;
}
