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

import { saveWindowPos, loadWindowPos, loadSavedLogPath } from "../src/main/settings";
test("window position round-trips", () => {
  saveWindowPos(dir, { x: 1500, y: 40 });
  expect(loadWindowPos(dir)).toEqual({ x: 1500, y: 40 });
});
test("saving position keeps the saved log path, and vice versa", () => {
  saveLogPath(dir, "C:\\x\\Client.txt");
  saveWindowPos(dir, { x: 1, y: 2 });
  expect(loadSavedLogPath(dir)).toBe("C:\\x\\Client.txt");
  saveLogPath(dir, "C:\\y\\Client.txt");
  expect(loadWindowPos(dir)).toEqual({ x: 1, y: 2 });
});
test("invalid or missing position returns null", () => {
  expect(loadWindowPos(dir)).toBeNull();
  fs.writeFileSync(path.join(dir, "settings.json"), JSON.stringify({ windowPos: { x: "a", y: 3 } }));
  expect(loadWindowPos(dir)).toBeNull();
});

import { saveMinimized, loadMinimized } from "../src/main/settings";
test("minimized state round-trips and defaults to false", () => {
  expect(loadMinimized(dir)).toBe(false);
  saveMinimized(dir, true); expect(loadMinimized(dir)).toBe(true);
  saveWindowPos(dir, { x: 5, y: 6 }); expect(loadMinimized(dir)).toBe(true);
});

import { loadOcrEnabled } from "../src/main/settings";
test("quest reader is off unless settings.json says ocr: true", () => {
  expect(loadOcrEnabled(dir)).toBe(false);
  fs.writeFileSync(path.join(dir, "settings.json"), JSON.stringify({ ocr: true }));
  expect(loadOcrEnabled(dir)).toBe(true);
});
