// Keeps the app itself on the device so it opens without a signal. Job data is cached separately by Firestore.
const CACHE = 'shinebook-808d4d2614b3', FILES = ["./","app.css","app.js","catalog.js","connect.js","firebase-config.js","icon-180.png","icon-512.png","logic.js","manifest.webmanifest","pdf.js","pdf.worker.js","vendor/exceljs.js","vendor/firebase.js","vendor/jspdf.js","vendor/jsqr.js","vendor/qrcode.js","web.css"];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('shinebook-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request))));
});
