import { test, expect } from "vitest";
import fs from "node:fs";
import { Controller } from "../src/main/controller";
import { loadRoute, loadChecklist } from "../src/core/route";

const route = loadRoute(JSON.parse(fs.readFileSync("data/act1.json", "utf8")));
const checklist = loadChecklist(JSON.parse(fs.readFileSync("data/checklist.json", "utf8")));
const line = (zone: string) => `2026/06/28 15:46:01 1 2 [INFO Client 5] [SCENE] Set Source [${zone}]`;
const mk = () => new Controller({ route, checklist, store: { load: () => ({ index: 0, checked: {} }), save: () => {} } });

test("full Act 1 run with town hops, repeats and a skipped optional zone ends at the last step", () => {
  const c = mk();
  const visited: string[] = [];
  c.onChange(v => visited.push(v.current.id));
  const zones = [
    "The Riverbank", "Clearfell Encampment", "Clearfell", "Clearfell Encampment", "Clearfell", // town hop + revisit
    "The Grelwood",                                  // skipped optional Mud Burrow
    "The Red Vale", "The Grelwood", "The Grim Tangle",
    "Cemetery of the Eternals", "Tomb of the Consort", "Mausoleum of the Praetor", "Cemetery of the Eternals",
    "Hunting Grounds", "Freythorn", "Hunting Grounds", "Ogham Farmlands", "Ogham Village", "The Manor Ramparts", "Ogham Manor",
  ];
  for (const zn of zones) c.handleLine(line(zn));
  expect(c.getView().current.id).toBe("a1-19");
  expect(visited).toEqual([...visited].sort()); // monotonic ids: never went backwards
});
test("noise lines between zone changes never move progress", () => {
  const c = mk();
  for (const l of ["", "[CRIT Client 1] Bone: x has no vertex influences", line("(null)"), line("Act 1"), line("Atlas")]) c.handleLine(l);
  expect(c.getView().index).toBe(0);
});

test("Devourer then town portal then back through Clearfell lands on the Grelwood step", () => {
  const c = mk();
  for (const zn of ["The Riverbank", "Clearfell Encampment", "Clearfell", "Mud Burrow"]) c.handleLine(line(zn));
  expect(c.getView().current.zone).toBe("Mud Burrow");
  expect(c.getView().current.objective).toMatch(/teleport to town/i);
  c.handleLine(line("Clearfell Encampment"));            // portal to town: stay on the Devourer step
  expect(c.getView().current.zone).toBe("Mud Burrow");
  c.handleLine(line("Clearfell"));                       // back out to Clearfell: new step
  expect(c.getView().current.objective).toMatch(/Grelwood/);
  expect(c.getView().current.zone).toBe("Clearfell");
  c.handleLine(line("The Grelwood"));
  expect(c.getView().current.zone).toBe("The Grelwood");
});

test("entering the Grim Tangle early then leaving to the Grelwood goes back to finding Una, then the route continues", () => {
  const c = mk();
  for (const zn of ["The Riverbank", "Clearfell Encampment", "Clearfell", "The Grelwood"]) c.handleLine(line(zn));
  expect(c.getView().current.id).toBe("a1-05");               // Find Una
  c.handleLine(line("The Grim Tangle"));                      // found it early: jumps ahead
  expect(c.getView().current.id).toBe("a1-08");
  c.handleLine(line("The Grelwood"));                         // leave back to the Grelwood: detour, go back
  expect(c.getView().current.id).toBe("a1-05");
  expect(c.getView().lastAutoMove).toEqual({ from: 8, to: 5 });
  for (const zn of ["The Red Vale", "The Grelwood", "The Grim Tangle"]) c.handleLine(line(zn));
  expect(c.getView().current.id).toBe("a1-08");               // normal order afterwards
});
test("detour return also works through a town portal", () => {
  const c = mk();
  for (const zn of ["The Riverbank", "Clearfell Encampment", "Clearfell", "The Grelwood", "The Grim Tangle", "Clearfell Encampment", "The Grelwood"]) c.handleLine(line(zn));
  expect(c.getView().current.id).toBe("a1-05");
});
test("a normal one-step move is never treated as a detour", () => {
  const c = mk();
  for (const zn of ["The Riverbank", "Clearfell Encampment", "Clearfell", "Mud Burrow", "Clearfell Encampment", "Clearfell"]) c.handleLine(line(zn));
  expect(c.getView().current.id).toBe("a1-04b");             // back to Clearfell after the Devourer, not reverted
});
test("after a skip, entering a skipped zone in between lands on that step", () => {
  const c = mk();
  for (const zn of ["The Riverbank", "Clearfell Encampment", "Clearfell", "The Grelwood", "The Grim Tangle", "The Red Vale"]) c.handleLine(line(zn));
  expect(c.getView().current.id).toBe("a1-06");
});
