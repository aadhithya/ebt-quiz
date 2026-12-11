import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const url = (path) => new URL(`../public/${path}`, import.meta.url);
const worker = readFileSync(url("sw.js"), "utf8");

test("the offline cache lists every script and data file, and only existing files", () => {
  for (const folder of ["js", "data", "flags"]) {
    for (const name of readdirSync(url(folder))) {
      assert.ok(worker.includes(`"${folder}/${name}"`), `${folder}/${name} missing from sw.js`);
    }
  }
  const listed = worker.match(/const FILES = \[([^\]]*)\]/)[1].match(/"[^"]+"/g);
  for (const quoted of listed) assert.ok(existsSync(url(quoted.slice(1, -1))), quoted);
});

test("builds can give the offline cache a new name", () => {
  assert.match(worker, /const BUILD = "dev";/);
});

test("the page preloads only files that exist", () => {
  const page = readFileSync(url("index.html"), "utf8");
  const links = [...page.matchAll(/rel="(?:module)?preload" href="([^"]+)"/g)];
  assert.ok(links.length > 0);
  for (const [, path] of links) assert.ok(existsSync(url(path)), path);
});

test("the manifest icons exist", () => {
  const manifest = JSON.parse(readFileSync(url("manifest.webmanifest"), "utf8"));
  for (const icon of manifest.icons) assert.ok(existsSync(url(icon.src)), icon.src);
});
