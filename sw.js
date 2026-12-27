// الشبكة أولاً ليصل التحديث فوراً، والنسخة المحفوظة عند انقطاع الإنترنت
const C = 'uq-v3', F = ['./', 'index.html', 'style.css', 'app.js', 'questions.js', 'icon.svg', 'manifest.webmanifest'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(F.map(u => new Request(u, {cache: 'reload'}))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('uq-') && x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // no-cache: يسأل الخادم دائماً فلا تبقى نسخة قديمة في المتصفح
  const own = e.request.url.startsWith(self.location.origin);
  e.respondWith((own ? fetch(e.request, {cache: 'no-cache'}) : fetch(e.request)).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); } return r; })
    .catch(() => caches.open(C).then(c => c.match(e.request, {ignoreSearch: true})).then(r => r || Response.error())));
});
