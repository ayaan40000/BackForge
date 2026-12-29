// Offline: precache the app shell + data on install, network-first after that
// (updates land on next open), cache fallback when offline.
// Voice packs (163 MB) are runtime-cached only, never precached.
// Bump VERSION when shipping; old caches are dropped on activate.
const VERSION = 'bf-4.13.0';
const PRECACHE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'app/favicon.svg',
  'app/apple-touch-icon.png',
  'app/icon-192.png',
  'app/icon-512.png',
  'app/vendor/htm-preact.mjs',
  'app/vendor/fonts/inter-latin-wght-normal.woff2',
  'app/vendor/fonts/space-grotesk-latin-600-normal.woff2',
  'app/css/app.css',
  'app/css/player.css',
  'app/css/tokens.css',
  'app/js/data.js',
  'app/js/desk.js',
  'app/js/engine/assessment.js',
  'app/js/engine/context.js',
  'app/js/engine/corrective.js',
  'app/js/engine/daily.js',
  'app/js/engine/dates.js',
  'app/js/engine/dose.js',
  'app/js/engine/impactful.js',
  'app/js/engine/kit.js',
  'app/js/engine/landmarks.js',
  'app/js/engine/library.js',
  'app/js/engine/live.js',
  'app/js/engine/nutrition.js',
  'app/js/engine/panel.js',
  'app/js/engine/photo-patterns.js',
  'app/js/engine/photo.js',
  'app/js/engine/physio.js',
  'app/js/engine/plan.js',
  'app/js/engine/posture.js',
  'app/js/engine/progress.js',
  'app/js/engine/pt-shots.js',
  'app/js/engine/saved.js',
  'app/js/engine/vault.js',
  'app/js/live/audio.js',
  'app/js/live/coach.js',
  'app/js/live/compiler.js',
  'app/js/live/player.js',
  'app/js/live/sentences.js',
  'app/js/live/session.js',
  'app/js/live/voice.js',
  'app/js/main.js',
  'app/js/media.js',
  'app/js/router.js',
  'app/js/screens/checkups.js',
  'app/js/screens/desk.js',
  'app/js/screens/food.js',
  'app/js/screens/kit.js',
  'app/js/screens/learn.js',
  'app/js/screens/live.js',
  'app/js/screens/measure.js',
  'app/js/screens/moves.js',
  'app/js/screens/panel.js',
  'app/js/screens/privacy.js',
  'app/js/screens/progress.js',
  'app/js/screens/ptphotos.js',
  'app/js/screens/saved.js',
  'app/js/screens/today.js',
  'app/js/screens/you.js',
  'app/js/store.js',
  'app/js/ui/demo.js',
  'app/js/ui/figure.js',
  'app/js/ui/icons.js',
  'app/js/ui/kit.js',
  'app/js/ui/overlay.js',
  'backend/data/exercises.json',
  'data/exercises-desk.json',
  'data/exercises-extra.json',
  'data/coaching.json',
  'data/voice-lines.json',
  'data/voice-pronounce.json',
  'data/assessments/movement-tests.json',
  'data/assessments/posture-tests.json',
  'data/media.json',
  'data/desk.json',
  'data/saved-moves.json',
  'data/foods.json',
  'data/figures.json',
  'data/tutorial.json',
  'app/voice/index.json'
];
self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION)
    // addAll is atomic: one 404 would sink the whole offline shell, so add
    // individually and keep whatever landed.
    .then(c => Promise.allSettled(PRECACHE.map(u => c.add(u))))
    .then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Range requests (voice .m4a seeking) must not be cached: a 206 put throws.
  if (e.request.headers.has('range')) return;
  e.respondWith(fetch(e.request).then(r => {
    // Never cache an error page: offline would then serve the 404 forever.
    if (r.ok && (r.type === 'basic' || r.type === 'default')) {
      const c = r.clone();
      caches.open(VERSION).then(x => x.put(e.request, c)).catch(() => {});
    }
    return r;
  }).catch(async () => {
    const hit = await caches.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    // Offline navigation to any route serves the cached shell (hash routing).
    if (e.request.mode === 'navigate') return caches.match('index.html');
    return Response.error();
  }));
});
