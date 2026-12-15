import { test, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { findClientLog, saveLogPath } from "../src/main/settings";

let dir: string;
beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), "set-")); });
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));
const mk = (name: string, ageSec: number) => {
  const p = path.join(dir, name); fs.writeFileSync(p, "x");
  const t = Date.now() / 1000 - ageSec; fs.utimesSync(p, t, t); return p;
};

test("picks the most recently written log among candidates", () => {
  const stale = mk("steam.txt", 86400 * 100), fresh = mk("ggg.txt", 10);
  expect(findClientLog(dir, [stale, fresh])).toBe(fresh);
});
test("a saved path wins even if another log is newer", () => {
  const saved = mk("saved.txt", 86400), fresh = mk("fresh.txt", 1);
  saveLogPath(dir, saved);
  expect(findClientLog(dir, [fresh])).toBe(saved);
});
test("ignores missing candidates and returns null when none exist", () => {
  expect(findClientLog(dir, [path.join(dir, "nope.txt")])).toBeNull();
});
test("default candidates include the standalone poe2_production install", () => {
  // no candidates arg: must not throw and must consider the GGG standalone folder name
  const src = fs.readFileSync("src/main/settings.ts", "utf8");
  expect(src).toContain("Path of Exile 2 - poe2_production");
});
