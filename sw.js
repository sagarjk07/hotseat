/* HotSeat service worker v5 — offline shell, never caches the events worker. */
var CACHE = "hotseat-v5";
var CORE = ["/", "/index.html", "/manifest.json", "/icon-192.png", "/icon-512.png", "/privacy.html", "/terms.html"];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(CORE); })
      .then(function () { return self.skipWaiting(); })
      .catch(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  /* Never touch cross-origin (events worker, fonts, analytics). */
  if (url.origin !== self.location.origin) return;

  var isNav = req.mode === "navigate" || url.pathname === "/" || url.pathname === "/index.html";
  if (isNav) {
    /* Network-first so players always get the freshest game, cache fallback offline. */
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put("/index.html", copy); });
        return res;
      }).catch(function () {
        return caches.match("/index.html").then(function (hit) { return hit || caches.match("/"); });
      })
    );
    return;
  }
  /* Cache-first for same-origin static assets, refreshed in the background. */
  event.respondWith(
    caches.match(req).then(function (hit) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || network;
    })
  );
});
