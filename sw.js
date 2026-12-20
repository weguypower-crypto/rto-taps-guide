/* RTO Services Hub - service worker (v1, 2026-12-20).
   Replaces the previous cache-first worker with a fixed cache name, which kept
   serving an old build after every deploy. Rules here:
     - cache name carries the build version, so a deploy starts a fresh cache
       and the old one is deleted on activate;
     - the app shell is NETWORK FIRST, so an installed copy always picks up the
       new build while online and still opens offline;
     - other same-origin files are stale-while-revalidate;
     - cross-origin requests (Appwrite sign-in, ad networks) are never touched. */
var VERSION = 'rto-shell-2026-12-20-2';
var SHELL = './index.html';

self.addEventListener('install', function (e) {
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    e.respondWith((async function () {
      try {
        var fresh = await fetch(req, { cache: 'no-store' });
        if (fresh && fresh.ok) {
          var c = await caches.open(VERSION);
          c.put(SHELL, fresh.clone());
        }
        return fresh;
      } catch (err) {
        var c2 = await caches.open(VERSION);
        var hit = await c2.match(SHELL);
        return hit || Response.error();
      }
    })());
    return;
  }

  e.respondWith((async function () {
    var c = await caches.open(VERSION);
    var hit = await c.match(req);
    var net = fetch(req).then(function (r) {
      if (r && r.ok) c.put(req, r.clone());
      return r;
    }).catch(function () { return null; });
    return hit || (await net) || Response.error();
  })());
});
