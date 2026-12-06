/* عامل الخدمة لمنصة النماذج الرقمية.
   عند نشر نسخة جديدة من index.html غيّر رقم VERSION ليصل التحديث إلى المستخدمين. */
const VERSION = 'diwan-pwa-v10';
const CORE = [
  './', './index.html', './manifest.webmanifest', './pwa.js',
  './vendor/tailwind.js', './vendor/filesaver-lite.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png', './icons/favicon-48.png'
];
/* مكتبات خارجية تُخزَّن عند أول اتصال (لتصدير PDF والخطوط) */
const EXTERNAL = [
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  'https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&family=Tajawal:wght@400;500;700;900&display=swap'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    /* الملفات الأساسية: كل ملف على حدة حتى لا يُفشل غياب ملف ثانوي التثبيت كله */
    await Promise.all(CORE.map((u) => cache.add(u).catch(() => null)));
    /* الخارجية: محاولة صامتة، وتنجح عند وجود اتصال */
    await Promise.all(EXTERNAL.map((u) =>
      fetch(u, { mode: 'no-cors' }).then((r) => cache.put(u, r)).catch(() => null)));
  })());
  /* لا skipWaiting تلقائياً: ننتظر موافقة المستخدم كي لا تُعاد الصفحة أثناء الكتابة */
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('diwan-pwa-') && key !== VERSION) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

async function swr(request, key) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(key || request, { ignoreSearch: !!key });
  const net = fetch(request).then((resp) => {
    if (resp && (resp.ok || resp.type === 'opaque')) cache.put(key || request, resp.clone());
    return resp;
  }).catch(() => null);
  return cached || (await net) || Response.error();
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  /* التنقل: نُقدّم الصفحة المخزنة فوراً ونحدّثها في الخلفية */
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(VERSION);
      const cached = await cache.match('./index.html', { ignoreSearch: true });
      const net = fetch(req).then((resp) => {
        if (resp && resp.ok) cache.put('./index.html', resp.clone());
        return resp;
      }).catch(() => null);
      return cached || (await net) || new Response('غير متصل', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    })());
    return;
  }

  if (url.origin === self.location.origin) { event.respondWith(swr(req)); return; }

  /* الخطوط والمكتبات الخارجية */
  if (/(^|\.)(googleapis|gstatic)\.com$/.test(url.hostname) || url.hostname === 'cdnjs.cloudflare.com') {
    event.respondWith(swr(req));
  }
});
