import { test, expect } from "vitest";
import fs from "node:fs";
import { loadRoute, loadChecklist } from "../src/core/route";

const act1 = JSON.parse(fs.readFileSync("data/act1.json", "utf8"));
const checklist = JSON.parse(fs.readFileSync("data/checklist.json", "utf8"));
const good = { act: 1, steps: [{ id: "a", zone: "Clearfell", objective: "Go" }] };

test("loadRoute accepts a valid route", () => expect(loadRoute(good).steps).toHaveLength(1));
test("loadRoute rejects duplicate step ids", () =>
  expect(() => loadRoute({ act: 1, steps: [good.steps[0], good.steps[0]] })).toThrow(/duplicate/i));
test("loadRoute rejects step missing zone", () =>
  expect(() => loadRoute({ act: 1, steps: [{ id: "a", objective: "x" }] })).toThrow(/zone/i));
test("loadRoute rejects non-object input", () => expect(() => loadRoute(null)).toThrow());
test("act1.json steps are non-empty and valid", () => expect(loadRoute(act1).steps.length).toBeGreaterThan(10));
test("every checklistIds entry in act1.json exists in checklist.json", () => {
  const ids = new Set(loadChecklist(checklist).map(c => c.id));
  for (const s of loadRoute(act1).steps) for (const id of s.checklistIds ?? []) expect(ids.has(id), id).toBe(true);
});
test("loadChecklist rejects duplicate ids", () =>
  expect(() => loadChecklist([{ id: "x", act: 1, label: "l", kind: "gem" }, { id: "x", act: 1, label: "l", kind: "gem" }])).toThrow(/duplicate/i));
test("step 1 tells the player to skip the Riverbank and go straight to the Miller", () => {
  const s = loadRoute(act1).steps[0];
  expect(s.zone).toBe("The Riverbank");
  expect(s.objective).toMatch(/skip the whole zone/i);
  expect(s.description).toMatch(/level 2/i);
});
test("step 2 says take the level 1 skill gem and run straight to Clearfell", () => {
  const s = loadRoute(act1).steps[1];
  expect(s.zone).toBe("Clearfell Encampment");
  expect(s.objective).toMatch(/skill gem/i);
  expect(s.objective).toMatch(/Clearfell/);
  expect(s.description).toMatch(/don't talk to anyone/i);
});
test("step 6 (Grelwood) leads with Una and the Hooded One, witch hut is optional underneath", () => {
  const s = loadRoute(act1).steps[5];
  expect(s.zone).toBe("The Grelwood");
  expect(s.objective).toMatch(/Una/); expect(s.objective).toMatch(/Hooded One/);
  const lines = s.description!.split("\n");
  expect(lines[0]).toMatch(/^Then find The Red Vale/);
  expect(lines[1]).toMatch(/^Optional: .*Witch Hut/);
});
test("step 7 (Red Vale) says take Runed Girdles from 3 Obelisks of Rust, with the Rust King note", () => {
  const s = loadRoute(act1).steps[6];
  expect(s.zone).toBe("The Red Vale");
  expect(s.objective).toMatch(/3 Obelisks of Rust/); expect(s.objective).toMatch(/Runed Girdles/);
  expect(s.description).toMatch(/Rust King.*3rd Obelisk|3rd Obelisk.*Rust King/);
});
test("girdles are only collected in the Red Vale; step 9 (Grim Tangle) no longer mentions them", () => {
  const steps = loadRoute(act1).steps;
  expect(steps[8].zone).toBe("The Grim Tangle");
  expect(`${steps[8].objective} ${steps[8].description}`).not.toMatch(/girdle/i);
  expect(steps[8].description).toMatch(/Optional: .*Rotten Druid/);
});
test("step 8 (back to Grelwood) says waypoint, stab the 3 Runic Seals, then the Grim Tangle", () => {
  const s = loadRoute(act1).steps[7];
  expect(s.zone).toBe("The Grelwood");
  expect(s.objective).toMatch(/waypoint/i);
  expect(s.objective).toMatch(/3 Runic Seals/);
  expect(s.objective).toMatch(/Grim Tangle$/);
});
test("step 14 (Hunting Grounds): town for rewards, back, on to Ogham; Crowbell and Freythorn as optional lines", () => {
  const s = loadRoute(act1).steps[13];
  expect(s.zone).toBe("Hunting Grounds");
  expect(s.objective).toMatch(/waypoint.*Clearfell Encampment.*claim rewards/i);
  expect(s.objective).toMatch(/Hunting Grounds.*Ogham/);
  const lines = s.description!.split("\n");
  expect(lines[0]).toMatch(/^Optional: .*Crowbell/);
  expect(lines[1]).toMatch(/^Optional: .*Freythorn.*Spirit Gem.*Spirit/);
});
test("step 18 (Ogham Village) has an optional Renly's tools line for the Salvage Bench under the main text", () => {
  const s = loadRoute(act1).steps[17];
  expect(s.zone).toBe("Ogham Village");
  const lines = s.description!.split("\n");
  expect(lines.length).toBeGreaterThan(1);
  expect(lines.at(-1)).toMatch(/^Optional: .*Renly's .*Tools.*Salvage Bench/);
});
