// Работа без интернета. При установке складываем в кэш все файлы приложения и дальше отдаём только оттуда.
// При каждой публикации меняйте VERSION: иначе браузер не узнает, что вышла новая версия.
const VERSION = '297734dee1';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

const HOME = new URL('./', self.location).href;            // папка приложения
const OURS = 'kopeika ' + new URL(HOME).pathname + ' ';    // на одном домене могут жить и другие приложения
const CACHE = OURS + VERSION;

self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await Promise.all(FILES.map(async f => {
    const url = new URL(f, HOME).href, r = await fetch(new Request(url, { cache: 'reload' })); // мимо обычного кэша браузера
    if (!r.ok) throw new Error(`${f}: ответ ${r.status}`);
    // ответ после переадресации браузер не примет как страницу — складываем содержимое без её следов
    await cache.put(url, r.redirected ? new Response(await r.blob(), { headers: { 'content-type': r.headers.get('content-type') ?? '' } }) : r);
  }));
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(OURS) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

// страница просит включить новую версию, когда человек нажал «Обновить»
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(HOME)) return; // чужое (курсы валют) идёт мимо
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), hit = await cache.match(r, { ignoreSearch: true, ignoreVary: true });
    if (hit) return hit;
    // незнакомый адрес в папке (например, LICENSES.txt) берём из сети, а без неё показываем само приложение
    return r.mode === 'navigate' ? fetch(r).catch(() => cache.match(HOME)) : fetch(r);
  })());
});
