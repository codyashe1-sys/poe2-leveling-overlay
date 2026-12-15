import { test, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { JsonStore, isSavedState, type SavedState } from "../src/core/store";

let dir: string, file: string;
const defaults: SavedState = { index: 0, checked: {} };
beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), "store-")); file = path.join(dir, "state.json"); });
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));
const mk = () => new JsonStore<SavedState>(file, defaults, isSavedState);

test("load returns defaults when file is missing", () => expect(mk().load()).toEqual(defaults));
test("load returns defaults when file contains invalid JSON", () => { fs.writeFileSync(file, "{oops"); expect(mk().load()).toEqual(defaults); });
test("load returns defaults when shape fails validate", () => { fs.writeFileSync(file, JSON.stringify({ index: "x" })); expect(mk().load()).toEqual(defaults); });
test("save then load round-trips", () => {
  const v = { index: 4, checked: { beira: true } };
  mk().save(v); expect(mk().load()).toEqual(v);
});
test("save writes atomically with no leftover temp file", () => {
  mk().save({ index: 1, checked: {} });
  expect(fs.readdirSync(dir)).toEqual(["state.json"]);
});
test("save creates missing parent directory", () => {
  const s = new JsonStore<SavedState>(path.join(dir, "sub", "s.json"), defaults, isSavedState);
  s.save({ index: 2, checked: {} }); expect(s.load().index).toBe(2);
});
