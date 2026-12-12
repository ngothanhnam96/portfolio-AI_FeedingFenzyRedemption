import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";

const root = join(dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const read = (path) => readFileSync(join(root, path), "utf8");

test("every module the game imports is preloaded, and nothing else", () => {
  const needed = new Set(["src/main.js"]);
  for (const path of needed) {
    for (const [, spec] of read(path).matchAll(/^(?:import|export)[^;]*?from\s+"(\.[^"]+)"/gm)) {
      needed.add(posix.join(posix.dirname(path), spec));
    }
  }
  const preloaded = [...read("index.html").matchAll(/rel="modulepreload" href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(preloaded.sort(), [...needed].sort());
});
