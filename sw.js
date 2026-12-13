// Guarda o app para abrir sem internet. Rede primeiro, cópia salva se falhar.
const CACHE = 'music-prime-v1';
const SHELL = ['./', 'index.html', 'css/app.css', 'css/glass.css', 'manifest.webmanifest', 'icons/icon-192.png',
  'js/main.js', 'js/views.js', 'js/store.js', 'js/player.js', 'js/queue.js', 'js/links.js',
  'js/id3.js', 'js/covers.js', 'js/icons.js', 'js/glass.js'];
const FONTS = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400..700&family=Unbounded:wght@500..700&display=swap';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

/** Salva as fontes já na primeira visita. Se falhar, o app usa a fonte do aparelho. */
async function saveFonts(cache) {
  try {
    const css = await fetch(FONTS);
    await cache.put(FONTS, css.clone());
    const files = [...(await css.text()).matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map((m) => m[1]);
    await cache.addAll([...new Set(files)]);
  } catch { /* sem fontes por enquanto */ }
}
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE)
    .then(async (c) => { await c.addAll(SHELL); await saveFonts(c); })
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('music-prime-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin !== location.origin && !FONT_HOSTS.includes(url.host)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(e.request);
      if (res.ok || res.type === 'opaque') cache.put(e.request, res.clone());
      return res;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: url.origin === location.origin, ignoreVary: true })) ?? Response.error();
    }
  })());
});
