import { readdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

const dist = path.resolve("dist");
const files = [];
async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) await walk(absolute);
    else if (entry.isFile() && entry.name !== "sw.js") {
      const relative = path.relative(dist, absolute).split(path.sep).join("/");
      files.push(relative);
    }
  }
}
await walk(dist);
const urls = ["./", ...files.sort().map((file) => `./${file}`)];
const cacheVersion = createHash("sha256").update(JSON.stringify(urls)).digest("hex").slice(0, 12);
const source = `const CACHE = "orbital-agenda-${cacheVersion}";
const PRECACHE = ${JSON.stringify(urls, null, 2)};
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then(async (response) => {
    if (response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  }).catch(() => request.mode === "navigate" ? caches.match("./index.html") : Response.error())));
});
`;
await writeFile(path.join(dist, "sw.js"), source);
console.log(`Offline cache generated: ${urls.length} resources`);
