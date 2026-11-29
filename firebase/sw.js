// Hifz Tracker service worker: lets the installed app open without internet.
// Network first: with internet the page always comes fresh from the site (a new version shows at once);
// without internet the last copy saved on the phone opens instead. Records are kept by Firestore's own offline store,
// and Google, Firebase and other sites are never touched here.
const CACHE = 'hifz-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin !== self.location.origin || u.pathname.startsWith('/__/')) return; // other sites, and Firebase sign-in pages
  e.respondWith(fetch(r).then((res) => {
    if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(r, copy)); }
    return res;
  }).catch(() => caches.match(r).then((m) => m || (r.mode === 'navigate' ? caches.match('/') : undefined))
    .then((m) => m || Response.error())));
});
