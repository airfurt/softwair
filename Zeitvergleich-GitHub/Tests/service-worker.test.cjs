const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = readFileSync(join(__dirname, "../sw.js"), "utf8");

function worker(scope, cached) {
  const handlers = {};
  const loaded = [];
  const deleted = [];
  const cacheNames = [];
  const requested = [];
  const prefix = "zeitvergleich-" + encodeURIComponent(new URL(scope).pathname) + "-";
  const cache = {
    addAll: async (urls) => loaded.push(...urls),
    match: async (url) => url === scope ? cached : undefined
  };
  const caches = {
    open: async (name) => { cacheNames.push(name); return cache; },
    keys: async () => [prefix + "v0", prefix + "v1", "another-app-cache"],
    delete: async (name) => { deleted.push(name); return true; }
  };
  const self = {
    registration: { scope },
    location: new URL("sw.js", scope),
    addEventListener: (type, handler) => { handlers[type] = handler; },
    skipWaiting: async () => {},
    clients: { claim: async () => {} }
  };
  vm.runInNewContext(source, {
    self, caches, URL, Response,
    fetch: async (request) => { requested.push(request.url); return new Response("Online"); }
  });

  return { handlers, loaded, deleted, cacheNames, requested };
}

async function lifecycle(handler) {
  let pending;
  handler({ waitUntil: (promise) => { pending = promise; } });
  await pending;
}

function navigate(instance, url) {
  let response;
  instance.handlers.fetch({
    request: { url, method: "GET", mode: "navigate" },
    respondWith: (promise) => { response = promise; }
  });
  return response;
}

test("Eine zwischengespeicherte Weiterleitung lässt sich als Seite öffnen", async () => {
  const cached = new Response("<title>Zeitvergleich</title>", {
    headers: { "Content-Type": "text/html; charset=utf-8" }
  });
  Object.defineProperty(cached, "redirected", { value: true });
  const instance = worker("https://example.test/zeitvergleich/", cached);
  const response = await navigate(instance, "https://example.test/zeitvergleich/");
  assert.equal(response.status, 200);
  assert.equal(response.redirected, false);
  assert.match(await response.text(), /Zeitvergleich/);
  assert.equal(instance.requested.length, 0);
});

test("GitHub-Pages-Unterordner behalten alle Offline-Dateien in ihrem eigenen Verzeichnis", async () => {
  const scope = "https://example.test/zeitvergleich/";
  const instance = worker(scope);
  await lifecycle(instance.handlers.install);
  assert.equal(instance.loaded.length, 8);
  assert.ok(instance.loaded.every(url => url.startsWith(scope)));
  assert.ok(instance.loaded.includes(scope));
  assert.ok(instance.loaded.includes(scope + "time.js"));
  await lifecycle(instance.handlers.activate);
  assert.deepEqual(instance.deleted, ["zeitvergleich-%2Fzeitvergleich%2F-v0"]);
});

test("Ein leerer Offline-Speicher lädt die Seite aus dem Netz", async () => {
  const scope = "https://example.test/zeitvergleich/";
  const instance = worker(scope);
  const response = await navigate(instance, scope);
  assert.equal(await response.text(), "Online");
  assert.deepEqual(instance.requested, [scope]);
});
