import { test, expect } from "vitest";
import { matchQuest } from "../src/core/questMatcher";
import type { Route } from "../src/core/route";

const s = (id: string, zone: string, quest?: string) => ({ id, zone, objective: id, quest });
const route: Route = { act: 1, steps: [
  s("1", "A", "Reaching Clearfell"), s("2", "B"), s("3", "C", "Secrets in the Dark"),
  s("4", "D", "Secrets in the Dark"), s("5", "E", "Sorrow Among Stones"),
] };

test("matches exact quest name", () => {
  const m = matchQuest("Sorrow Among Stones", route)!;
  expect(m.stepId).toBe("5"); expect(m.confidence).toBeGreaterThanOrEqual(0.99);
});
test("matches with OCR noise (one or two wrong characters)", () => {
  const m = matchQuest("Sorr0w Amnng St0nes", route)!;
  expect(m.stepId).toBe("5"); expect(m.confidence).toBeGreaterThan(0.8);
});
test("finds the quest inside a multi-line quest log", () => {
  const m = matchQuest("QUESTS\nSecrets in the Dark\nFind the Tree of Souls\n", route)!;
  expect(m.stepId).toBe("3");
});
test("returns null for empty string", () => expect(matchQuest("", route)).toBeNull());
test("returns null for unrelated text", () => expect(matchQuest("xqzv lorem ipsum 123", route)).toBeNull());
test("picks the later step when the quest spans several steps and progress is past the first", () => {
  expect(matchQuest("Secrets in the Dark", route, 3)!.stepId).toBe("4");
  expect(matchQuest("Secrets in the Dark", route, 0)!.stepId).toBe("3");
});
test("route with no quest names never matches", () =>
  expect(matchQuest("anything", { act: 1, steps: [s("1", "A")] })).toBeNull());
