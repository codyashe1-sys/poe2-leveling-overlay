import { test, expect } from "vitest";
import { ProgressEngine } from "../src/core/progress";
import type { Route } from "../src/core/route";

const z = (id: string, zone: string) => ({ id, zone, objective: id });
const route: Route = { act: 1, steps: [z("1", "A"), z("2", "Town"), z("3", "B"), z("4", "C"), z("5", "B"), z("6", "D"), z("7", "E"), z("8", "F")] };

test("onZone advances when zone matches the next step", () => {
  const e = new ProgressEngine(route);
  expect(e.onZone("Town")).toEqual({ moved: true, from: 0, to: 1 });
  expect(e.current.id).toBe("2");
});
test("onZone takes the first later match, never skipping a step in an earlier zone", () => {
  const e = new ProgressEngine(route, 2); // at B(3); next C(4), then B(5)
  e.onZone("B");
  expect(e.index).toBe(2);              // B is the current zone, step 5 must not be jumped to
  e.onZone("C");
  expect(e.index).toBe(3);
  e.onZone("B");
  expect(e.index).toBe(4);
});
test("onZone ignores unknown zones", () => {
  const e = new ProgressEngine(route);
  expect(e.onZone("Nowhere").moved).toBe(false);
  expect(e.index).toBe(0);
});
test("revisiting the current step's zone does not advance", () => {
  const e = new ProgressEngine(route, 2);
  expect(e.onZone("B").moved).toBe(false);
});
test("town hop to an earlier step's zone does not move backwards", () => {
  const e = new ProgressEngine(route, 3);
  expect(e.onZone("Town").moved).toBe(false);
  expect(e.index).toBe(3);
});
test("skipping an optional step within the window still follows", () => {
  const e = new ProgressEngine(route, 2); // at B, skip C, go to D? D is index+3 -> within window
  expect(e.onZone("D").moved).toBe(true);
  expect(e.index).toBe(5);
});
test("next/prev clamp at ends", () => {
  const e = new ProgressEngine(route);
  e.prev(); expect(e.index).toBe(0);
  for (let i = 0; i < 20; i++) e.next();
  expect(e.index).toBe(7);
});
test("setIndex rejects out-of-range", () => {
  const e = new ProgressEngine(route);
  expect(() => e.setIndex(99)).toThrow();
  expect(() => e.setIndex(-1)).toThrow();
});
test("constructor clamps a bad startIndex; upcoming and serialize work", () => {
  const e = new ProgressEngine(route, 500);
  expect(e.index).toBe(7);
  expect(new ProgressEngine(route, 1).upcoming(2).map(s => s.id)).toEqual(["3", "4"]);
  expect(new ProgressEngine(route, 4).serialize()).toEqual({ index: 4 });
});
