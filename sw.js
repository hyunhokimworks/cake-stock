// 앱 화면 파일을 캐시해 오프라인에서도 열리게 한다. 동기화 요청(Supabase)은 건드리지 않는다.
const V = 'cake-v6';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'seed.js', 'manifest.webmanifest',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['abak-choco-crunch','abak-cup','abak-strawberry-crunch','abak-whole','basque-cheese','basque-cheese-piece','brownie-rudolph','chestnut-cream','cream-top-scs','fresh-strawberry-cream','gateau','gf-choco-piece','matcha-abak-whole','oval-tiramisu','padding-bear','pave-choco','pave-petit','scs','scs-2tier','scs-cup','strawberry-sled','strawberry-yogurt-tree','sweetpotato-cream','sweetpotato-petit','tiramisu-cup','white-scs','white-scs-cup','white-snow','winter-deep-choco','winter-red-berry','winter-snowman'].map(n => `img/${n}.webp`)];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true })));
});
