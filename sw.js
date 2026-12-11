// Makes the app open instantly and work offline: everything is served from this device.
// A release gets a cache of its own, filled completely before it takes over, so old and new
// files never mix. The page already open keeps running; the next launch shows the update.
const BUILD = "05991c0-1797000220"; // stamped by every build and deploy
const CACHE = `ebt-${BUILD}`;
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

async function precache() {
  const cache = await caches.open(CACHE);
  // "reload" skips the browser's HTTP cache, so an update never stores stale copies.
  const download = (paths) =>
    cache.addAll(paths.map((path) => new Request(path, { cache: "reload" })));
  await download(FILES);
  const questions = await (await cache.match("data/questions.json")).json();
  await download(questions.filter((q) => q.image).map((q) => q.image));
}

// Earlier releases leave their caches behind.
async function removeOldCaches() {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)));
}

async function fromDevice(request) {
  const cache = await caches.open(CACHE);
  return (await cache.match(request, { ignoreSearch: true })) ?? fetch(request);
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) =>
  event.waitUntil(removeOldCaches().then(() => self.clients.claim())),
);
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(fromDevice(request));
});
