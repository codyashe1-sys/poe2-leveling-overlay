import { test, expect } from "vitest";
import { Controller } from "../src/main/controller";
import type { SavedState } from "../src/core/store";
import type { Route, ChecklistItem } from "../src/core/route";

const z = (id: string, zone: string, extra = {}) => ({ id, zone, objective: id, ...extra });
const route: Route = { act: 1, steps: [z("1", "A"), z("2", "B", { checklistIds: ["x"] }), z("3", "C"), z("4", "D"), z("5", "E")] };
const checklist: ChecklistItem[] = [{ id: "x", act: 1, label: "X thing", kind: "buff" }];
const line = (zone: string) => `2026/06/28 15:46:01 1 2 [INFO Client 5] [SCENE] Set Source [${zone}]`;

function make(initial: SavedState = { index: 0, checked: {} }) {
  const saved: SavedState[] = [];
  const c = new Controller({ route, checklist, store: { load: () => initial, save: s => saved.push(structuredClone(s)) } });
  const views: ReturnType<Controller["getView"]>[] = [];
  c.onChange(v => views.push(v));
  return { c, saved, views };
}

test("handleLine with a matching zone advances and emits a view with lastAutoMove", () => {
  const { c, views } = make();
  c.handleLine(line("B"));
  expect(views).toHaveLength(1);
  expect(views[0].current.id).toBe("2");
  expect(views[0].lastAutoMove).toEqual({ from: 0, to: 1 });
});
test("non-zone and non-matching lines emit nothing", () => {
  const { c, views } = make();
  c.handleLine("[INFO Client 5] : hello"); c.handleLine(line("Nowhere"));
  expect(views).toHaveLength(0);
});
test("toggleItem persists and appears in view", () => {
  const { c, saved } = make();
  c.toggleItem("x");
  expect(c.getView().checklist[0].checked).toBe(true);
  expect(saved.at(-1)!.checked).toEqual({ x: true });
  c.toggleItem("x");
  expect(c.getView().checklist[0].checked).toBe(false);
});
test("toggleItem ignores unknown ids", () => {
  const { c, saved } = make(); c.toggleItem("nope"); expect(saved).toHaveLength(0);
});
test("undoAutoMove restores the index from before a skipping auto move", () => {
  const { c } = make();
  c.handleLine(line("C")); // 0 -> 2
  expect(c.getView().current.id).toBe("3");
  c.undoAutoMove();
  expect(c.getView().current.id).toBe("1");
  expect(c.getView().lastAutoMove).toBeUndefined();
});
test("manual next/prev persist index and clear lastAutoMove", () => {
  const { c, saved } = make();
  c.handleLine(line("B")); c.next();
  expect(saved.at(-1)!.index).toBe(2);
  expect(c.getView().lastAutoMove).toBeUndefined();
});
test("restores saved index and checks on construction", () => {
  const { c } = make({ index: 3, checked: { x: true } });
  expect(c.getView().current.id).toBe("4");
  expect(c.getView().checklist[0].checked).toBe(true);
});

const qroute: Route = { act: 1, steps: [z("1", "A", { quest: "Alpha Quest" }), z("2", "B", { quest: "Beta Quest" }), z("3", "C", { quest: "Gamma Quest" })] };
function mkq() {
  const c = new Controller({ route: qroute, checklist: [], store: { load: () => ({ index: 0, checked: {} }), save: () => {} } });
  return c;
}
test("garbage OCR text never changes the index", () => {
  const c = mkq();
  c.applyQuestText("qwertyuiop asdfgh"); c.applyQuestText("");
  expect(c.getView().index).toBe(0); expect(c.getView().suggestion).toBeUndefined();
});
test("OCR never moves the step on its own, even on an exact match; it only suggests", () => {
  const c = mkq(); c.applyQuestText("Gamma Quest");
  expect(c.getView().index).toBe(0); expect(c.getView().lastAutoMove).toBeUndefined();
  expect(c.getView().suggestion?.stepId).toBe("3");
});
test("medium-confidence OCR match becomes a suggestion that can be accepted", () => {
  const c = mkq(); c.applyQuestText("Gam-a Qu_st");
  expect(c.getView().index).toBe(0);
  expect(c.getView().suggestion?.stepId).toBe("3");
  c.acceptSuggestion(); expect(c.getView().index).toBe(2); expect(c.getView().suggestion).toBeUndefined();
});
test("OCR match behind the current step is ignored", () => {
  const c = mkq(); c.next(); c.next(); c.applyQuestText("Alpha Quest");
  expect(c.getView().index).toBe(2);
});

test("reset goes back to step 1, clears every tick and pending chips, and saves", () => {
  const { c, saved, views } = make({ index: 3, checked: { x: true } });
  c.handleLine(line("E"));                    // auto move 3 -> 4 (chip showing)
  c.reset();
  const v = c.getView();
  expect(v.index).toBe(0);
  expect(v.checklist.every(i => !i.checked)).toBe(true);
  expect(v.lastAutoMove).toBeUndefined();
  expect(v.suggestion).toBeUndefined();
  expect(saved.at(-1)).toEqual({ index: 0, checked: {} });
  expect(views.at(-1)!.index).toBe(0);
});
