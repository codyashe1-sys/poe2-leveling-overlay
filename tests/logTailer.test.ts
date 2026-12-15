import { test, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { LogTailer } from "../src/core/logTailer";

let dir: string, file: string, t: LogTailer | null, lines: string[];
const wait = (ms = 80) => new Promise(r => setTimeout(r, ms));
const make = () => { t = new LogTailer(file, l => lines.push(l), 20); t.start(); };

beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), "tail-")); file = path.join(dir, "Client.txt"); lines = []; t = null; });
afterEach(() => { t?.stop(); fs.rmSync(dir, { recursive: true, force: true }); });

test("emits appended lines", async () => {
  fs.writeFileSync(file, ""); make(); await wait();
  fs.appendFileSync(file, "a\nb\n"); await wait();
  expect(lines).toEqual(["a", "b"]);
});
test("ignores content present before start", async () => {
  fs.writeFileSync(file, "old\n"); make(); await wait();
  fs.appendFileSync(file, "new\n"); await wait();
  expect(lines).toEqual(["new"]);
});
test("recovers when file is truncated and rewritten", async () => {
  fs.writeFileSync(file, "x".repeat(50) + "\n"); make(); await wait();
  fs.writeFileSync(file, "fresh\n"); await wait();
  expect(lines).toEqual(["fresh"]);
});
test("starts emitting once a missing file is created", async () => {
  make(); await wait();
  fs.writeFileSync(file, "hello\n"); await wait();
  expect(lines).toEqual(["hello"]);
});
test("does not emit a partial line until its newline arrives", async () => {
  fs.writeFileSync(file, ""); make(); await wait();
  fs.appendFileSync(file, "par"); await wait();
  expect(lines).toEqual([]);
  fs.appendFileSync(file, "tial\n"); await wait();
  expect(lines).toEqual(["partial"]);
});
