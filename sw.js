// Makes the installed app work offline. Online, the network always wins, so an update
// shows up on the next load without any cache versioning.
const CACHE = "ebt";
const FILES = [
  "./",
  "index.html",
  "styles.css",
  "manifest.webmanifest",
  "js/app.js",
  "js/core.js",
  "js/icons.js",
  "js/ui.js",
  "js/version.js",
  "data/catalog.json",
  "data/questions.json",
  "data/topics.json",
  "data/explanations.de.json",
  "data/explanations.en.json",
  "flags/BW.png",
  "flags/BY.png",
  "flags/BE.png",
  "flags/BB.png",
  "flags/HB.png",
  "flags/HH.png",
  "flags/HE.png",
  "flags/MV.png",
  "flags/NI.png",
  "flags/NW.png",
  "flags/RP.png",
  "flags/SL.png",
  "flags/SN.png",
  "flags/ST.png",
  "flags/SH.png",
  "flags/TH.png",
  "icons/favicon.png",
  "icons/icon-maskable.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
];

// Pictures only change with a new release, which downloads them all again, so they come
// straight from the cache. Code and data still ask the network first.
async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  return (await cache.match(request)) ?? networkFirst(request);
}

// Drop files that a release no longer uses.
async function prune() {
  const cache = await caches.open(CACHE);
  const questions = await (await cache.match("data/questions.json")).json();
  const used = [...FILES, ...questions.map((q) => q.image).filter(Boolean)];
  const keep = new Set(used.map((path) => new URL(path, self.location).href));
  const stale = (await cache.keys()).filter((request) => !keep.has(request.url));
  await Promise.all(stale.map((request) => cache.delete(request)));
}

async function precache() {
  const cache = await caches.open(CACHE);
  // "reload" skips the browser's HTTP cache, so an update never stores stale copies.
  const download = (paths) =>
    cache.addAll(paths.map((path) => new Request(path, { cache: "reload" })));
  await download(FILES);
  const questions = await (await cache.match("data/questions.json")).json();
  await download(questions.filter((q) => q.image).map((q) => q.image));
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request, { cache: "no-cache" });
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const saved = await cache.match(request, { ignoreSearch: true });
    if (saved) return saved;
    throw error;
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) =>
  event.waitUntil(prune().then(() => self.clients.claim())),
);
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  const picture = /\/(img|flags|icons)\//.test(new URL(request.url).pathname);
  event.respondWith(picture ? cacheFirst(request) : networkFirst(request));
});
// build 6ad4b2c
