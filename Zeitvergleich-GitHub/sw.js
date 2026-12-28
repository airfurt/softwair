"use strict";

const scope = self.registration.scope;
const prefix = "zeitvergleich-" + encodeURIComponent(new URL(scope).pathname) + "-";
const cacheName = prefix + "v1";
const homeURL = new URL("./", scope).href;
const shell = [
  "./", "./styles.css", "./time.js", "./zones.js", "./app.js", "./manifest.webmanifest",
  "./icon-192.png", "./icon-512.png"
].map(path => new URL(path, scope).href);

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

async function navigationResponse(request) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(homeURL);
  if (!cached) return fetch(request);

  // A cached page may originate from a redirect. A fresh response can also
  // be returned to navigation requests that use manual redirect handling.
  return new Response(cached.body, {
    status: cached.status,
    statusText: cached.statusText,
    headers: cached.headers
  });
}

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;
  if (event.request.mode === "navigate") {
    event.respondWith(navigationResponse(event.request));
    return;
  }
  event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(event.request)) ?? fetch(event.request)));
});
